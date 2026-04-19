#!/usr/bin/env bun
// Seed a pending_approval case by running the real pipeline (watcher → classifier
// → researcher → drafter) for a specific user. Usage:
//   bun run scripts/seed-pending.ts <userEmail> [scenario]
// where scenario ∈ { uhc_pa, anthem_denial, cigna_oon } (default: uhc_pa).
// Run from a container that has access to postgres + redis + k2/claude keys.
export {};

import { sql } from "../shared/db";
import { publishEvent } from "../shared/events";

const [email, scenario = "uhc_pa"] = process.argv.slice(2);
if (!email) {
  console.error("Usage: bun run scripts/seed-pending.ts <userEmail> [scenario]");
  process.exit(2);
}

const SCENARIOS: Record<string, { from: string; subject: string; body: string }> = {
  uhc_pa: {
    from: "priorauth@uhc.com",
    subject: "Prior Authorization Denied — Auth #PA-DEMO-1104",
    body: `UnitedHealthcare Prior Authorization Decision

Member: Al Libaan Kazi
Request ID: PA-DEMO-1104
Requested service: Lumbar MRI with contrast (CPT 72148/72149)
Requesting provider: Dr. Jonathan Reyes, NPI 1619022847
Date received: April 18, 2026

Decision: DENIED
Clinical rationale: UHC Medical Policy MMG-042 requires documented conservative
therapy (physical therapy or NSAIDs) for at least 6 weeks prior to advanced
imaging for low back pain. Submitted records show only 3 weeks of PT.

Appeal deadline: 60 days from receipt.`,
  },
  anthem_denial: {
    from: "claims-noreply@anthem.com",
    subject: "Claim #ABC-DEMO-2210 — Determination Notice",
    body: `Dear Member,

We have reviewed your claim dated April 14, 2026 for CPT 77067 (Screening
Mammogram, Bilateral).

Determination: DENIED
Reason: Not medically necessary per Anthem Clinical Policy CG-MED-23.
Amount billed: $842.00
Member responsibility: $842.00

You may appeal in writing within 180 days.`,
  },
  cigna_oon: {
    from: "memberservices@cigna.com",
    subject: "Explanation of Benefits — Out of Network Provider",
    body: `Cigna EOB

Provider: Northside Emergency Physicians (out of network)
Service: Emergency department visit, level 4
Date of service: April 10, 2026
Billed: $3,412.00
Allowed: $721.00
Member responsibility (balance bill): $2,691.00

This service was provided out of network. Member balance is due.`,
  },
};

const picked = SCENARIOS[scenario];
if (!picked) {
  console.error(`Unknown scenario ${scenario}. Options: ${Object.keys(SCENARIOS).join(", ")}`);
  process.exit(2);
}

const [user] = await sql`SELECT id FROM users WHERE email = ${email}`;
if (!user) {
  console.error(`No user with email ${email}`);
  process.exit(2);
}

const userId = user.id as string;
const externalId = `seed-${Date.now()}`;
const rawText = `From: ${picked.from}\nSubject: ${picked.subject}\n\n${picked.body}`;

const rows = await sql`
  INSERT INTO cases (user_id, type, status, adverse_action_doc, source_external_id, escalation_tier)
  VALUES (${userId}, 'claim_denial', 'detected', ${rawText}, ${externalId}, 'none')
  RETURNING id
`;
const caseRow = rows[0];
if (!caseRow) throw new Error("Insert failed");
const caseId = caseRow.id as string;

await sql`
  INSERT INTO events (case_id, agent_name, event_type, payload)
  VALUES (${caseId}, 'watcher', 'adverse_action_detected', ${sql.json({ source: "seed", scenario })})
`;

await publishEvent("adverse_action.detected", {
  caseId,
  userId,
  candidate: {
    source: "gmail",
    rawText,
    senderDomain: picked.from.split("@")[1] ?? undefined,
    receivedAt: new Date().toISOString(),
  },
});

console.log(JSON.stringify({ caseId, userId, scenario, status: "detected" }));
process.exit(0);
