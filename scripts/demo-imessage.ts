#!/usr/bin/env bun
// End-to-end iMessage ingest demo: register fresh user → set iMessage handle
// → push a denial message through the webhook route (or live openclaw poll
// if --live is passed) → case appears → optionally run the full pipeline.
//
// Two modes:
//   default   — uses /api/ingest/imessage webhook (works without openclaw daemon)
//   --live    — uses /api/watchers/imessage/poll (needs openclaw imessage channel
//               configured for the handle)
//
// Usage:
//   bun run scripts/demo-imessage.ts [--base http://localhost:3010] [--skip-process] [--live]
//
// Prints wall-clock per step. Exits non-zero on any failure.
export {};

const args = process.argv.slice(2);
const baseIdx = args.indexOf("--base");
const BASE = baseIdx >= 0 && args[baseIdx + 1] ? args[baseIdx + 1]! : "http://localhost:3010";
const SKIP_PROCESS = args.includes("--skip-process");
const LIVE = args.includes("--live");

const ts = Date.now();
const EMAIL = `imsg-demo-${ts}@overturn.test`;
const PASSWORD = "imessage-demo-1234";
const HANDLE = `+1555${String(ts).slice(-7)}`;

let cookie = "";

function captureCookie(r: Response): void {
  const raw = r.headers.get("set-cookie");
  if (!raw) return;
  const first = raw.split(";")[0];
  if (first) cookie = first;
}

function authed(extra: Record<string, string> = {}): Record<string, string> {
  return cookie ? { ...extra, cookie } : extra;
}

const wallStart = Date.now();
function step(label: string, msg: string, t0: number) {
  const dt = Date.now() - t0;
  const wall = ((Date.now() - wallStart) / 1000).toFixed(1);
  console.log(`· ${label} [+${dt}ms, t=${wall}s] ${msg}`);
}

const FORWARDED_DENIAL = `Fwd: from UnitedHealthcare <member-svc@uhc.com>

Dear Member,

Your prior authorization request #PA-IMSG-${ts} for Humira (adalimumab) 40mg has been DENIED.

Denial reason: Per UnitedHealthcare medical policy UM.2024.018, step therapy with an anti-TNF agent is required. Our records do not show a documented trial of methotrexate within the past 12 months.

Appeal deadline: 180 days from receipt.

Sincerely,
UnitedHealthcare Clinical Services`;

async function main() {
  console.log(`→ imessage demo @ ${BASE}  mode=${LIVE ? "live-openclaw" : "webhook"}`);
  console.log(`→ fresh user: ${EMAIL}`);
  console.log(`→ imessage handle: ${HANDLE}`);
  console.log("");

  // 1. Health.
  {
    const t = Date.now();
    const r = await fetch(`${BASE}/health`);
    if (!r.ok) throw new Error(`gateway not healthy: ${r.status}`);
    step("health", "ok", t);
  }

  // 2. Register + onboard.
  {
    const t = Date.now();
    const r = await fetch(`${BASE}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: EMAIL, password: PASSWORD, displayName: "iMessage Demo" }),
    });
    if (!r.ok) throw new Error(`register failed: ${r.status} ${await r.text()}`);
    captureCookie(r);
    const d = (await r.json()) as { user: { id: string } };
    step("register", `user=${d.user.id.slice(0, 8)}`, t);
  }
  {
    const t = Date.now();
    const r = await fetch(`${BASE}/api/onboarding/complete`, {
      method: "POST",
      headers: authed({ "content-type": "application/json" }),
      body: JSON.stringify({ policyText: "iMessage demo SPD." }),
    });
    if (!r.ok) throw new Error(`onboard failed: ${r.status} ${await r.text()}`);
    step("onboard", "ok", t);
  }

  // 3. Save iMessage handle on user settings.
  {
    const t = Date.now();
    const r = await fetch(`${BASE}/api/settings`, {
      method: "PUT",
      headers: authed({ "content-type": "application/json" }),
      body: JSON.stringify({ imessageHandle: HANDLE }),
    });
    if (!r.ok) throw new Error(`settings put failed: ${r.status} ${await r.text()}`);
    const d = (await r.json()) as { settings: { imessageHandle: string | null } };
    step("settings.handle", `imessage=${d.settings.imessageHandle}`, t);
  }

  // 4. Ingest: webhook route (always works) or live openclaw poll.
  let caseId = "";
  if (LIVE) {
    const t = Date.now();
    const r = await fetch(`${BASE}/api/watchers/imessage/poll`, {
      method: "POST",
      headers: authed(),
      signal: AbortSignal.timeout(30_000),
    });
    if (!r.ok) throw new Error(`imessage poll failed: ${r.status} ${await r.text()}`);
    const d = (await r.json()) as { processed: number; results: { externalId: string; preview: string }[] };
    step("imessage.live-poll", `${d.processed} message(s) ingested`, t);
    if (d.processed === 0) {
      console.log("\n(no new messages found — nothing to process. Send one to the handle and rerun.)");
      return;
    }
  } else {
    const t = Date.now();
    const r = await fetch(`${BASE}/api/ingest/imessage`, {
      method: "POST",
      headers: authed({ "content-type": "application/json" }),
      body: JSON.stringify({
        messageId: `demo-${ts}`,
        date: new Date().toISOString(),
        from: HANDLE,
        text: FORWARDED_DENIAL,
      }),
    });
    if (!r.ok) throw new Error(`webhook ingest failed: ${r.status} ${await r.text()}`);
    const d = (await r.json()) as { caseId: string | null; ingested: boolean; reason?: string };
    if (!d.ingested || !d.caseId) throw new Error(`not ingested: ${d.reason ?? "unknown"}`);
    caseId = d.caseId;
    step("imessage.webhook", `caseId=${caseId.slice(0, 8)}`, t);
  }

  // 5. In LIVE mode we don't know caseId — pull latest case for the user.
  if (!caseId) {
    const t = Date.now();
    const r = await fetch(`${BASE}/api/cases?limit=1`, { headers: authed() });
    if (!r.ok) throw new Error(`cases list failed: ${r.status}`);
    const d = (await r.json()) as { cases: { id: string; source_external_id: string | null }[] };
    const match = d.cases.find((c) => c.source_external_id?.startsWith("imessage:"));
    if (!match) throw new Error("no imessage case found after poll");
    caseId = match.id;
    step("case.locate", `caseId=${caseId.slice(0, 8)}`, t);
  }

  if (SKIP_PROCESS) {
    console.log("\n(skipping LLM pipeline per --skip-process)");
    await fetch(`${BASE}/api/auth/logout`, { method: "POST", headers: authed() });
    return;
  }

  // 6. Full pipeline.
  {
    const t = Date.now();
    const r = await fetch(`${BASE}/api/cases/${caseId}/process`, {
      method: "POST",
      headers: authed({ "content-type": "application/json" }),
      body: "{}",
      signal: AbortSignal.timeout(240_000),
    });
    if (!r.ok) throw new Error(`process failed: ${r.status} ${await r.text()}`);
    const d = (await r.json()) as {
      classification: { caseType: string; insurer?: string };
      precedentCount: number;
      draftedAppealPreview: string;
    };
    step(
      "pipeline",
      `type=${d.classification.caseType} insurer=${d.classification.insurer ?? "?"} precedents=${d.precedentCount}`,
      t,
    );
    console.log("\n── appeal preview (first 500 chars) ──");
    console.log(d.draftedAppealPreview.slice(0, 500));
    console.log("──────────────────────────────────────");
  }

  // 7. Logout.
  await fetch(`${BASE}/api/auth/logout`, { method: "POST", headers: authed() });

  const total = ((Date.now() - wallStart) / 1000).toFixed(1);
  console.log(`\n✓ imessage demo complete in ${total}s`);
}

main().catch((err) => {
  console.error(`\n✗ imessage demo failed: ${(err as Error).message}`);
  process.exit(1);
});
