#!/usr/bin/env bun
// Smoke-test gateway endpoints the UI depends on. Exits non-zero on any failure.
// Usage: bun run scripts/demo-smoke.ts [--base http://localhost:3010] [--skip-process]
export {};

const args = process.argv.slice(2);
const BASE =
  args[args.indexOf("--base") + 1] && args.indexOf("--base") >= 0
    ? args[args.indexOf("--base") + 1]
    : "http://localhost:3010";
const SKIP_PROCESS = args.includes("--skip-process");

// Each smoke run provisions a fresh user, so repeat runs never collide.
const ts = Date.now();
const SMOKE_EMAIL = `smoke-${ts}@overturn.test`;
const SMOKE_PASSWORD = "smoke-testing-123";

let cookie = "";

function captureCookie(r: Response): void {
  const raw = r.headers.get("set-cookie");
  if (!raw) return;
  const first = raw.split(";")[0];
  if (first) cookie = first;
}

function authedHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return cookie ? { ...extra, cookie } : extra;
}

const DENIAL = `Dear Member,

Your prior authorization request #PA-SMOKE-${ts} for Humira (adalimumab) 40mg has been DENIED.

Denial reason: Per UnitedHealthcare medical policy UM.2024.018, step therapy required.

Appeal deadline: 180 days from receipt.

Sincerely,
UnitedHealthcare Clinical Services`;

interface Check {
  name: string;
  run: () => Promise<string>;
}

const checks: Check[] = [];
let caseId = "";

checks.push({
  name: "GET /health",
  run: async () => {
    const r = await fetch(`${BASE}/health`);
    if (!r.ok) throw new Error(`status ${r.status}`);
    return await r.text();
  },
});

checks.push({
  name: "POST /api/auth/register (fresh smoke user)",
  run: async () => {
    const r = await fetch(`${BASE}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: SMOKE_EMAIL,
        password: SMOKE_PASSWORD,
        displayName: "Smoke Tester",
      }),
    });
    if (!r.ok) throw new Error(`status ${r.status}: ${await r.text()}`);
    captureCookie(r);
    const d = (await r.json()) as { user: { id: string } };
    return `user=${d.user.id.slice(0, 8)}`;
  },
});

checks.push({
  name: "POST /api/onboarding/complete",
  run: async () => {
    const r = await fetch(`${BASE}/api/onboarding/complete`, {
      method: "POST",
      headers: authedHeaders({ "content-type": "application/json" }),
      body: JSON.stringify({ policyText: "Smoke test SPD." }),
    });
    if (!r.ok) throw new Error(`status ${r.status}: ${await r.text()}`);
    return "ok";
  },
});

checks.push({
  name: "GET /api/cases (empty list)",
  run: async () => {
    const r = await fetch(`${BASE}/api/cases`, { headers: authedHeaders() });
    if (!r.ok) throw new Error(`status ${r.status}: ${await r.text()}`);
    const d = (await r.json()) as { cases: unknown[] };
    return `${d.cases.length} cases`;
  },
});

checks.push({
  name: "POST /api/ingest",
  run: async () => {
    const r = await fetch(`${BASE}/api/ingest`, {
      method: "POST",
      headers: authedHeaders({ "content-type": "application/json" }),
      body: JSON.stringify({
        rawText: DENIAL,
        source: "gmail",
        senderDomain: "uhc.com",
      }),
    });
    if (!r.ok) throw new Error(`status ${r.status}: ${await r.text()}`);
    const d = (await r.json()) as { caseId: string };
    caseId = d.caseId;
    return `caseId=${caseId.slice(0, 8)}`;
  },
});

checks.push({
  name: "GET /api/cases/:id",
  run: async () => {
    if (!caseId) throw new Error("no caseId from ingest");
    const r = await fetch(`${BASE}/api/cases/${caseId}`, {
      headers: authedHeaders(),
    });
    if (!r.ok) throw new Error(`status ${r.status}: ${await r.text()}`);
    const d = (await r.json()) as { case: { status: string } };
    return `status=${d.case.status}`;
  },
});

if (!SKIP_PROCESS) {
  checks.push({
    name: "POST /api/cases/:id/process (classify→research→draft, ~70s)",
    run: async () => {
      const r = await fetch(`${BASE}/api/cases/${caseId}/process`, {
        method: "POST",
        headers: authedHeaders({ "content-type": "application/json" }),
        body: "{}",
        signal: AbortSignal.timeout(240_000),
      });
      if (!r.ok) throw new Error(`status ${r.status}: ${await r.text()}`);
      const d = (await r.json()) as {
        classification: { caseType: string };
        precedentCount: number;
        draftedAppealPreview: string;
      };
      return `type=${d.classification.caseType} precedents=${d.precedentCount} draft=${d.draftedAppealPreview.length}ch`;
    },
  });

  checks.push({
    name: "GET /api/cases/:id (post-draft)",
    run: async () => {
      const r = await fetch(`${BASE}/api/cases/${caseId}`, {
        headers: authedHeaders(),
      });
      const d = (await r.json()) as {
        case: { status: string; drafted_appeal_text: string | null };
      };
      if (d.case.status !== "pending_approval") {
        throw new Error(`expected pending_approval, got ${d.case.status}`);
      }
      if (!d.case.drafted_appeal_text) throw new Error("no draft text");
      return `status=${d.case.status} draftLen=${d.case.drafted_appeal_text.length}`;
    },
  });
}

checks.push({
  name: "GET /api/cases/:id/events",
  run: async () => {
    if (!caseId) throw new Error("no caseId");
    const r = await fetch(`${BASE}/api/cases/${caseId}/events`, {
      headers: authedHeaders(),
    });
    if (!r.ok) throw new Error(`status ${r.status}: ${await r.text()}`);
    const d = (await r.json()) as { events: unknown[] };
    return `${d.events.length} events`;
  },
});

checks.push({
  name: "GET /api/cases (unauth → 401)",
  run: async () => {
    const r = await fetch(`${BASE}/api/cases`);
    if (r.status !== 401) throw new Error(`expected 401, got ${r.status}`);
    return "401";
  },
});

checks.push({
  name: "POST /api/auth/logout",
  run: async () => {
    const r = await fetch(`${BASE}/api/auth/logout`, {
      method: "POST",
      headers: authedHeaders(),
    });
    if (!r.ok) throw new Error(`status ${r.status}`);
    return "ok";
  },
});

let failed = 0;
for (const c of checks) {
  process.stdout.write(`· ${c.name} ... `);
  const t = Date.now();
  try {
    const msg = await c.run();
    console.log(`OK [${Date.now() - t}ms] ${msg}`);
  } catch (err) {
    console.log(`FAIL [${Date.now() - t}ms] ${(err as Error).message}`);
    failed++;
  }
}

console.log(failed ? `\n✗ ${failed}/${checks.length} failed` : `\n✓ ${checks.length}/${checks.length} passed`);
process.exit(failed ? 1 : 0);
