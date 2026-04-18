#!/usr/bin/env bun
// End-to-end OpenClaw portal demo: sign up → ingest a denial → run the full
// appeal pipeline → submit via the insurer portal using the OpenClaw browser
// agent. Falls back to a `MOCK-PORTAL-...` confirmation if the OpenClaw
// daemon isn't installed, so this demo is ALWAYS runnable.
//
// Install OpenClaw first for the real-browser path:
//   bun add -g openclaw@latest
//   openclaw onboard --non-interactive --accept-risk --install-daemon
//
// Usage: bun run scripts/demo-openclaw.ts [--base http://localhost:3010] [--skip-process]
//
// This demonstrates Overturn's Eragon / OpenClaw integration: a real browser
// agent clicking through a live insurer portal to submit the drafted appeal.
export {};

const args = process.argv.slice(2);
const baseIdx = args.indexOf("--base");
const BASE = baseIdx >= 0 && args[baseIdx + 1] ? args[baseIdx + 1]! : "http://localhost:3010";
const SKIP_PROCESS = args.includes("--skip-process");

const ts = Date.now();
const EMAIL = `oc-demo-${ts}@overturn.test`;
const PASSWORD = "openclaw-demo-1234";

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

const DENIAL = `Dear Member,

Your prior authorization request #PA-OCDEMO-${ts} for Skyrizi (risankizumab-rzaa) 150mg has been DENIED by Anthem Blue Cross.

Denial reason: Per Anthem medical policy CG-DRUG-123, the requested biologic requires step therapy with an anti-TNF agent. Our records do not show a documented trial of Humira or Enbrel within the past 24 months.

You have 180 days from the date of this letter to submit a written appeal.

Sincerely,
Anthem Blue Cross Clinical Services`;

async function main() {
  console.log(`→ openclaw portal demo @ ${BASE}`);
  console.log(`→ fresh user: ${EMAIL}`);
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
      body: JSON.stringify({ email: EMAIL, password: PASSWORD, displayName: "OpenClaw Demo" }),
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
      body: JSON.stringify({ policyText: "OpenClaw demo SPD." }),
    });
    if (!r.ok) throw new Error(`onboard failed: ${r.status} ${await r.text()}`);
    step("onboard", "ok", t);
  }

  // 3. Ingest the denial as a case.
  let caseId = "";
  {
    const t = Date.now();
    const r = await fetch(`${BASE}/api/ingest`, {
      method: "POST",
      headers: authed({ "content-type": "application/json" }),
      body: JSON.stringify({ rawText: DENIAL, source: "gmail" }),
    });
    if (!r.ok) throw new Error(`ingest failed: ${r.status} ${await r.text()}`);
    const d = (await r.json()) as { caseId: string };
    caseId = d.caseId;
    step("ingest", `caseId=${caseId.slice(0, 8)}`, t);
  }

  // 4. Run pipeline (classify → research → draft). The portal submit in step
  // 5 requires a drafted appeal, so --skip-process exits here with a note.
  if (SKIP_PROCESS) {
    console.log("\n(skipping LLM pipeline per --skip-process — portal submit needs a drafted appeal, exiting)");
    await fetch(`${BASE}/api/auth/logout`, { method: "POST", headers: authed() });
    return;
  }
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
  }

  // 5. Submit via portal (OpenClaw). Returns MOCK-PORTAL-... if daemon down.
  {
    const t = Date.now();
    const r = await fetch(`${BASE}/api/cases/${caseId}/submit`, {
      method: "POST",
      headers: authed({ "content-type": "application/json" }),
      body: JSON.stringify({ method: "portal" }),
      signal: AbortSignal.timeout(240_000),
    });
    if (!r.ok) throw new Error(`submit failed: ${r.status} ${await r.text()}`);
    const d = (await r.json()) as {
      method?: string;
      confirmationId?: string;
      trackingNumber?: string;
    };
    const conf = d.confirmationId ?? d.trackingNumber ?? "<none>";
    const isMock = conf.startsWith("MOCK-PORTAL");
    const note = isMock
      ? "(OpenClaw daemon not detected — install to see a real browser drive the portal)"
      : "(real OpenClaw browser submission)";
    step("portal.submit", `${conf} ${note}`, t);
  }

  // 6. Read back the submitted case.
  {
    const t = Date.now();
    const r = await fetch(`${BASE}/api/cases/${caseId}`, { headers: authed() });
    if (!r.ok) throw new Error(`fetch case failed: ${r.status}`);
    const d = (await r.json()) as {
      case: {
        status: string;
        submission_method: string | null;
        submission_confirmation_id: string | null;
      };
    };
    step(
      "case.fetch",
      `status=${d.case.status} method=${d.case.submission_method ?? "—"} conf=${d.case.submission_confirmation_id ?? "—"}`,
      t,
    );
  }

  // 7. Logout.
  await fetch(`${BASE}/api/auth/logout`, { method: "POST", headers: authed() });

  const total = ((Date.now() - wallStart) / 1000).toFixed(1);
  console.log(`\n✓ openclaw portal demo complete in ${total}s`);
}

main().catch((err) => {
  console.error(`\n✗ openclaw demo failed: ${(err as Error).message}`);
  process.exit(1);
});
