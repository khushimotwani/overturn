import { sql } from "../../shared/db";
import { publishEvent } from "../../shared/events";
import { complete } from "../../shared/llm";
import { createLogger } from "../../shared/logger";
import { classifierPrompt } from "../../shared/prompts/classifier";
import { ClassificationSchema } from "../../shared/types";

const log = createLogger("classifier");

export async function handleClassification(
  caseId: string,
): Promise<{ caseId: string; classification: unknown }> {
  // Fetch the case
  const [caseRow] = await sql`SELECT * FROM cases WHERE id = ${caseId}`;
  if (!caseRow) {
    throw new Error(`Case ${caseId} not found — ensure watcher created it before classifying`);
  }

  if (caseRow.classification) {
    log.info("Classification already exists, skipping", { caseId, status: caseRow.status });
    return { caseId, classification: caseRow.classification };
  }

  const denialText = caseRow.adverse_action_doc as string;

  log.info("Classifying denial", { caseId, textLength: denialText.length });

  // Call LLM for classification
  const result = await complete({
    prompt: classifierPrompt(denialText),
    schema: ClassificationSchema,
    model: "k2-think-v2",
    temperature: 0.1,
  });

  const classification = result.content;

  // Update case
  await sql`
    UPDATE cases SET
      type = ${classification.caseType},
      status = 'classified',
      classification = ${sql.json(classification)},
      deadline = ${classification.deadlineDate ?? null}
    WHERE id = ${caseId}
  `;

  // Log event
  await sql`
    INSERT INTO events (case_id, agent_name, event_type, payload)
    VALUES (
      ${caseId}, 'classifier', 'case_classified',
      ${JSON.stringify({ classification, model: result.model, tokens: result.tokensUsed })}
    )
  `;

  // Publish for researcher
  await publishEvent("case.classified", { caseId, classification });

  log.info("Classification complete", {
    caseId,
    type: classification.caseType,
    framework: classification.legalFramework,
    confidence: classification.confidence,
  });

  return { caseId, classification };
}
