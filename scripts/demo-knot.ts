#!/usr/bin/env bun
// End-to-end Knot demo: sign up fresh user → pull flagged surprise-bill charges
// from Knot (or its offline preview stub) → ingest the first one → run the full
// classify/research/draft pipeline → show the auto-generated appeal.
//
// Runs clean without a real Knot key: the gateway's /api/demo/knot/preview
// endpoint returns deterministic sample data so the flow always has something
// to act on. When KNOT_API_KEY is set in the gateway env + the user has a
// knot_user_id persisted, the preview step is identical but the underlying
// ingestion pipeline picks up the real sandbox/prod transactions next poll.
//
// Usage: bun run scripts/demo-knot.ts [--base http://localhost:3010] [--skip-process]
//
// Prints each step with wall-clock timing. Exits non-zero on failure.
export {};

const args = process.argv.slice(2);
const baseIdx = args.indexOf("--base");
const BASE = baseIdx >= 0 && args[baseIdx + 1] ? args[baseIdx + 1]! : "http://localhost:3010";
const SKIP_PROCESS = args.includes("--skip-process");

const ts = Date.now();
const EMAIL = `knotdemo-${ts}@overturn.test`;
const PASSWORD = "knot-demo-1234";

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

interface KnotPreviewTx {
  id: string;
  merchant: string;
  date: string;
  amount: number;
  mcc: string;
  flaggedReason: string;
}

function formatAsIngestText(tx: KnotPreviewTx): string {
  return [
    "Transaction from Knot (surprise-bill watcher):",
    `Merchant: ${tx.merchant}`,
    `Date: ${tx.date}`,
    `Amount: USD ${tx.amount.toFixed(2)}`,
    `MCC: ${tx.mcc}`,
    `Flag: ${tx.flaggedReason}`,
    "",
    "This charge was flagged by Overturn's Knot-backed billing watcher as a",
    "likely out-of-network, surprise, or overbilled medical charge worth",
    "appealing under the No Surprises Act or the member's plan rules.",
  ].join("\n");
}

const wallStart = Date.now();
function step(label: string, msg: string, t0: number) {
  const dt = Date.now() - t0;
  const wall = ((Date.now() - wallStart) / 1000).toFixed(1);
  console.log(`· ${label} [+${dt}ms, t=${wall}s] ${msg}`);
}

async function main() {
  console.log(`→ knot demo @ ${BASE}`);
  console.log(`→ fresh user: ${EMAIL}`);
  console.log("");

  // 1. Health.
  {
    const t = Date.now();
    const r = await fetch(`${BASE}/health`);
    if (!r.ok) throw new Error(`gateway not healthy: ${r.status}`);
    step("health", "ok", t);
  }

  // 2. Register.
  {
    const t = Date.now();
    const r = await fetch(`${BASE}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: EMAIL, password: PASSWORD, displayName: "Knot Demo" }),
    });
    if (!r.ok) throw new Error(`register failed: ${r.status} ${await r.text()}`);
    captureCookie(r);
    const d = (await r.json()) as { user: { id: string } };
    step("register", `user=${d.user.id.slice(0, 8)}`, t);
  }

  // 3. Onboard (so the UI-equivalent flow is complete).
  {
    const t = Date.now();
    const r = await fetch(`${BASE}/api/onboarding/complete`, {
      method: "POST",
      headers: authed({ "content-type": "application/json" }),
      body: JSON.stringify({ policyText: "Knot demo SPD." }),
    });
    if (!r.ok) throw new Error(`onboard failed: ${r.status} ${await r.text()}`);
    step("onboard", "ok", t);
  }

  // 4. Knot preview: pull flagged surprise-bill charges.
  let flagged: KnotPreviewTx[] = [];
  {
    const t = Date.now();
    const r = await fetch(`${BASE}/api/demo/knot/preview`, { headers: authed() });
    if (!r.ok) throw new Error(`knot preview failed: ${r.status} ${await r.text()}`);
    const d = (await r.json()) as { transactions: KnotPreviewTx[] };
    flagged = d.transactions;
    step("knot.preview", `${flagged.length} flagged medical charge(s)`, t);
    for (const tx of flagged) {
      console.log(`    • ${tx.date}  $${tx.amount.toFixed(2)}  ${tx.merchant}`);
      console.log(`      ↳ ${tx.flaggedReason}`);
    }
  }

  if (flagged.length === 0) {
    console.log("\n(no flagged charges — demo already ingested them in a prior run; rerun /api/demo/reset to clear)");
    return;
  }

  // 5. Pick the largest charge and ingest as a case (source=knot).
  const tx = flagged.reduce((a, b) => (b.amount > a.amount ? b : a));
  let caseId = "";
  {
    const t = Date.now();
    const r = await fetch(`${BASE}/api/ingest`, {
      method: "POST",
      headers: authed({ "content-type": "application/json" }),
      body: JSON.stringify({
        rawText: formatAsIngestText(tx),
        source: "knot",
        sourceExternalId: `knot:${tx.id}`,
      }),
    });
    if (!r.ok) throw new Error(`ingest failed: ${r.status} ${await r.text()}`);
    const d = (await r.json()) as { caseId: string };
    caseId = d.caseId;
    step("ingest", `caseId=${caseId.slice(0, 8)}`, t);
  }

  if (SKIP_PROCESS) {
    console.log("\n(skipping LLM pipeline per --skip-process)");
    return;
  }

  // 6. Full pipeline: classify → research → draft.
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
      classification: { caseType: string; primaryIssue?: string };
      precedentCount: number;
      draftedAppealPreview: string;
    };
    step(
      "pipeline",
      `type=${d.classification.caseType} precedents=${d.precedentCount} draftLen=${d.draftedAppealPreview.length}`,
      t,
    );
  }

  // 7. Read back final case + appeal preview.
  {
    const t = Date.now();
    const r = await fetch(`${BASE}/api/cases/${caseId}`, { headers: authed() });
    if (!r.ok) throw new Error(`fetch case failed: ${r.status}`);
    const d = (await r.json()) as {
      case: { status: string; drafted_appeal_text: string | null };
    };
    step("case.fetch", `status=${d.case.status}`, t);
    if (d.case.drafted_appeal_text) {
      console.log("\n── auto-generated appeal (first 600 chars) ──");
      console.log(d.case.drafted_appeal_text.slice(0, 600));
      console.log("─────────────────────────────────────────────");
    }
  }

  // 8. Logout (clean up).
  {
    const t = Date.now();
    await fetch(`${BASE}/api/auth/logout`, { method: "POST", headers: authed() });
    step("logout", "ok", t);
  }

  const total = ((Date.now() - wallStart) / 1000).toFixed(1);
  console.log(`\n✓ knot demo complete in ${total}s`);
}

main().catch((err) => {
  console.error(`\n✗ knot demo failed: ${(err as Error).message}`);
  process.exit(1);
});
