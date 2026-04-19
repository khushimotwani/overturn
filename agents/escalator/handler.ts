import { sql } from "../../shared/db";
import { publishEvent } from "../../shared/events";
import { createLogger } from "../../shared/logger";
import type { EscalationTier } from "../../shared/types";

const log = createLogger("escalator");

// Escalation ladder
const ESCALATION_ORDER: EscalationTier[] = [
  "none",
  "internal_appeal_level_2",
  "external_review",
  "state_insurance_commissioner",
  "state_attorney_general",
];

// Response window in days per framework
const RESPONSE_WINDOWS: Record<string, number> = {
  erisa: 30,
  no_surprises_act: 30,
  state_insurance_law: 45,
  fdcpa: 30,
  medicare: 60,
  medicaid: 45,
};

export async function handleEscalationCheck(): Promise<
  Array<{ caseId: string; newTier: string }>
> {
  // Find cases that are past their response window
  const overdueCases = await sql`
    SELECT id, classification, escalation_tier, submitted_at
    FROM cases
    WHERE status IN ('submitted', 'awaiting_response', 'escalated')
    AND submitted_at IS NOT NULL
    AND submitted_at < NOW() - INTERVAL '30 days'
    AND escalation_tier != 'state_attorney_general'
  `;

  const results: Array<{ caseId: string; newTier: string }> = [];

  for (const caseRow of overdueCases) {
    const currentTier = caseRow.escalation_tier as EscalationTier;
    const currentIdx = ESCALATION_ORDER.indexOf(currentTier);
    const nextTier = ESCALATION_ORDER[currentIdx + 1];

    if (!nextTier) continue;

    await escalateCase(caseRow.id as string, nextTier, "Response window expired");
    results.push({ caseId: caseRow.id as string, newTier: nextTier });
  }

  log.info("Escalation check complete", { escalated: results.length });
  return results;
}

export async function handleForceEscalate(
  caseId: string,
  reason?: string,
): Promise<{ caseId: string; newTier: string }> {
  const [caseRow] = await sql`
    SELECT escalation_tier FROM cases WHERE id = ${caseId}
  `;

  if (!caseRow) throw new Error(`Case ${caseId} not found`);

  const currentTier = caseRow.escalation_tier as EscalationTier;
  const currentIdx = ESCALATION_ORDER.indexOf(currentTier);
  const nextTier = ESCALATION_ORDER[currentIdx + 1];

  if (!nextTier) {
    throw new Error(`Case ${caseId} is already at maximum escalation tier`);
  }

  const finalReason = reason?.trim() || "User-initiated escalation";
  await escalateCase(caseId, nextTier, finalReason);
  return { caseId, newTier: nextTier };
}

async function escalateCase(
  caseId: string,
  newTier: EscalationTier,
  reason: string,
): Promise<void> {
  await sql`
    UPDATE cases SET
      status = 'escalated',
      escalation_tier = ${newTier}
    WHERE id = ${caseId}
  `;

  await sql`
    INSERT INTO events (case_id, agent_name, event_type, payload)
    VALUES (${caseId}, 'escalator', 'case_escalated', ${JSON.stringify({
      newTier,
      reason,
    })})
  `;

  await publishEvent("case.escalated", { caseId, tier: newTier, reason });

  try {
    const [row] = await sql`SELECT user_id FROM cases WHERE id = ${caseId}`;
    if (row) {
      const { notifyEscalated } = await import("../../shared/email");
      await notifyEscalated(row.user_id as string, caseId, newTier);
    }
  } catch (err) {
    log.warn("notifyEscalated failed", { error: String(err) });
  }

  log.info("Case escalated", { caseId, newTier, reason });
}
