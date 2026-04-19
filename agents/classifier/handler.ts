import { sql } from "../../shared/db";
import { publishEvent } from "../../shared/events";
import { complete } from "../../shared/llm";
import { createLogger } from "../../shared/logger";
import { classifierPrompt } from "../../shared/prompts/classifier";
import { ClassificationSchema, type Classification } from "../../shared/types";

const log = createLogger("classifier");

export async function handleClassification(
  caseId: string,
): Promise<{ caseId: string; classification: unknown }> {
  const [caseRow] = await sql`SELECT * FROM cases WHERE id = ${caseId}`;
  if (!caseRow) {
    throw new Error(`Case ${caseId} not found — ensure watcher created it before classifying`);
  }

  if (caseRow.classification) {
    log.info("Classification already exists, skipping", { caseId, status: caseRow.status });
    return { caseId, classification: caseRow.classification };
  }

  const denialText = caseRow.adverse_action_doc as string;

  log.info("Triaging denial", { caseId, textLength: denialText.length });

  const result = await complete({
    prompt: classifierPrompt(denialText),
    schema: ClassificationSchema,
    model: "k2-think-v2",
    temperature: 0.1,
  });

  const classification = result.content as Classification;
  const score = computeCareContinuityScore(classification);

  await sql`
    UPDATE cases SET
      type = ${classification.caseType},
      status = 'classified',
      classification = ${sql.json(classification)},
      deadline = ${classification.deadlineDate ?? null},
      urgency_tier = ${classification.urgencyTier},
      care_continuity_score = ${score},
      time_to_treatment_days_saved = ${classification.timeToTreatmentDaysSaved ?? null}
    WHERE id = ${caseId}
  `;

  await sql`
    INSERT INTO events (case_id, agent_name, event_type, payload)
    VALUES (
      ${caseId}, 'classifier', 'case_classified',
      ${JSON.stringify({
        classification,
        careContinuityScore: score,
        model: result.model,
        tokens: result.tokensUsed,
      })}
    )
  `;

  await publishEvent("case.classified", { caseId, classification });

  // Emergent + urgent cases branch into the Care Pathway pipeline in parallel
  // with the research/draft path. Routine cases skip it.
  if (classification.urgencyTier !== "routine") {
    await publishEvent("case.triaged", {
      caseId,
      urgency: classification.urgencyTier,
      classification,
    });
  }

  log.info("Triage complete", {
    caseId,
    type: classification.caseType,
    framework: classification.legalFramework,
    urgency: classification.urgencyTier,
    harm: classification.harmOfDelay,
    score,
  });

  return { caseId, classification };
}

// Care Continuity Score: composite 0-100. Higher = better projected outcome.
// Narrative tool, not a clinical instrument. Appeal drafted bumps it; appeal
// submitted bumps it more; pathway action landed bumps it most.
function computeCareContinuityScore(c: Classification): number {
  const base =
    c.urgencyTier === "emergent" ? 35 :
    c.urgencyTier === "urgent" ? 55 :
    70;
  const saved = Math.min(20, Math.max(0, c.timeToTreatmentDaysSaved ?? 0));
  const frameworkBonus =
    c.legalFramework === "erisa" ? 5 :
    c.legalFramework === "no_surprises_act" ? 5 : 0;
  return Math.max(0, Math.min(100, base + saved + frameworkBonus));
}
