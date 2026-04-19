import { sql } from "../../shared/db";
import { publishEvent } from "../../shared/events";
import { complete } from "../../shared/llm";
import { createLogger } from "../../shared/logger";
import { drafterPrompt } from "../../shared/prompts/drafter";
import type { Classification, ResearchResult } from "../../shared/types";

const log = createLogger("drafter");

export async function handleDraft(
  caseId: string,
): Promise<{ caseId: string; appealText: string }> {
  const [caseRow] = await sql`SELECT * FROM cases WHERE id = ${caseId}`;
  if (!caseRow) {
    throw new Error(`Case ${caseId} not found`);
  }

  if (caseRow.drafted_appeal_text) {
    log.info("Draft already exists, skipping", { caseId, status: caseRow.status });
    return { caseId, appealText: caseRow.drafted_appeal_text as string };
  }

  const classification = caseRow.classification as Classification;
  const research = caseRow.research as ResearchResult;

  if (!classification || !research) {
    throw new Error(`Case ${caseId} missing classification or research — run earlier agents first`);
  }

  const [userRow] = await sql`SELECT email FROM users WHERE id = ${caseRow.user_id}`;

  log.info("Drafting appeal", { caseId, framework: classification.legalFramework });

  await sql`UPDATE cases SET status = 'drafting' WHERE id = ${caseId}`;

  const result = await complete({
    prompt: drafterPrompt(
      classification,
      research.precedents,
      research.relevantPolicyClauses,
      {
        email: (userRow?.email as string | undefined) ?? null,
        denialDocument: (caseRow.adverse_action_doc as string | null) ?? null,
      },
      research.clinicalGuidelines ?? [],
      research.clinicalArguments ?? [],
      research.legalArguments ?? [],
    ),
    model: "k2-think-v2",
    temperature: 0.4,
    maxTokens: 8192,
  });

  const appealText = result.rawText;

  // Gateway serves this as a printable HTML page (/api/cases/:id/appeal.html).
  // Storing a relative path keeps it cors-safe for the Vite dev proxy and the
  // production bundle alike.
  const appealUrl = `/api/cases/${caseId}/appeal.html`;

  await sql`
    UPDATE cases SET
      status = 'drafted',
      drafted_appeal_text = ${appealText},
      drafted_appeal_url = ${appealUrl}
    WHERE id = ${caseId}
  `;

  await sql`
    INSERT INTO events (case_id, agent_name, event_type, payload)
    VALUES (${caseId}, 'drafter', 'case_drafted', ${JSON.stringify({
      model: result.model,
      tokens: result.tokensUsed,
      appealLength: appealText.length,
    })})
  `;

  await publishEvent("case.drafted", {
    caseId,
    appealText,
    appealUrl,
  });

  try {
    const { notifyDraftReady } = await import("../../shared/email");
    const insurer =
      (caseRow.classification as { insurer?: string } | null)?.insurer ?? null;
    await notifyDraftReady(caseRow.user_id as string, caseId, insurer);
  } catch (err) {
    log.warn("notifyDraftReady failed", { error: String(err) });
  }

  log.info("Draft complete", { caseId, length: appealText.length });

  return { caseId, appealText };
}
