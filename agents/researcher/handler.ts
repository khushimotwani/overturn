import {
  buildQueryFromClassification,
  isDrugDenial,
  searchTrials,
} from "../../shared/clinical-trials";
import { sql } from "../../shared/db";
import { embedText, toPgVector } from "../../shared/embed";
import { publishEvent } from "../../shared/events";
import { complete } from "../../shared/llm";
import { createLogger } from "../../shared/logger";
import {
  bulletinsAsPolicyClauses,
  findBulletins,
} from "../../shared/policy-bulletins";
import { researcherPrompt } from "../../shared/prompts/researcher";
import type {
  Classification,
  ClinicalTrial,
  Precedent,
  ResearchResult,
} from "../../shared/types";

const log = createLogger("researcher");

export async function handleResearch(
  caseId: string,
): Promise<{ caseId: string; research: ResearchResult }> {
  const [caseRow] = await sql`SELECT * FROM cases WHERE id = ${caseId}`;
  if (!caseRow) {
    throw new Error(`Case ${caseId} not found`);
  }

  if (caseRow.research) {
    log.info("Research already exists, skipping", { caseId, status: caseRow.status });
    return { caseId, research: caseRow.research as ResearchResult };
  }

  const classification = caseRow.classification as Classification;
  if (!classification) {
    throw new Error(`Case ${caseId} has no classification — run classifier first`);
  }

  log.info("Researching case", { caseId, insurer: classification.insurer });

  await sql`UPDATE cases SET status = 'researching' WHERE id = ${caseId}`;

  // Search precedent DB via pgvector similarity
  const precedents = await searchPrecedents(classification);

  // For drug/prescription denials, pull supporting clinical trials from ClinicalTrials.gov.
  const rawText = (caseRow.adverse_action_doc as string | null) ?? "";
  const supportingTrials = await gatherSupportingTrials(classification, rawText);

  // Match insurer clinical-policy bulletins cited by the denial and feed them
  // into the prompt alongside precedent language. This gives the LLM the
  // insurer's own written criteria to quote against them.
  const matchedBulletins = findBulletins({
    insurer: classification.insurer,
    denialReason: classification.denialReason,
    procedureCode: classification.procedureCode ?? undefined,
    diagnosisCode: classification.diagnosisCode ?? undefined,
    rawText,
  });
  const bulletinClauses = bulletinsAsPolicyClauses(matchedBulletins);
  const precedentClauses = precedents.map((p) => p.reasoning);

  // Use LLM to synthesize legal arguments
  const llmResult = await complete({
    prompt: researcherPrompt(
      classification,
      [...bulletinClauses, ...precedentClauses],
      supportingTrials,
    ),
    model: "k2-think-v2",
    temperature: 0.2,
  });

  let legalArguments: string[] = [];
  let relevantPolicyClauses: string[] = bulletinClauses;
  let medicalPolicyBulletin: string | undefined =
    matchedBulletins[0]?.id;

  try {
    const parsed = JSON.parse(llmResult.rawText);
    legalArguments = parsed.legalArguments ?? [];
    if (Array.isArray(parsed.relevantPolicyClauses) && parsed.relevantPolicyClauses.length > 0) {
      relevantPolicyClauses = parsed.relevantPolicyClauses;
    }
    medicalPolicyBulletin = parsed.medicalPolicyBulletin ?? medicalPolicyBulletin;
  } catch {
    legalArguments = [llmResult.rawText];
  }

  const research: ResearchResult = {
    precedents,
    relevantPolicyClauses,
    medicalPolicyBulletin,
    legalArguments,
    supportingTrials: supportingTrials.length > 0 ? supportingTrials : undefined,
  };

  // Update case
  await sql`
    UPDATE cases SET
      status = 'researched',
      research = ${sql.json(research)}
    WHERE id = ${caseId}
  `;

  await sql`
    INSERT INTO events (case_id, agent_name, event_type, payload)
    VALUES (${caseId}, 'researcher', 'case_researched', ${JSON.stringify({
      precedentCount: precedents.length,
      argumentCount: legalArguments.length,
      trialCount: supportingTrials.length,
      bulletinCount: matchedBulletins.length,
    })})
  `;

  await publishEvent("case.researched", {
    caseId,
    research,
  });

  log.info("Research complete", {
    caseId,
    precedents: precedents.length,
    arguments: legalArguments.length,
    trials: supportingTrials.length,
  });

  return { caseId, research };
}

async function searchPrecedents(classification: Classification): Promise<Precedent[]> {
  // Vector similarity via pgvector cosine distance. Falls back to ILIKE if embedding fails.
  const query = `${classification.insurer} ${classification.denialReason}`;

  try {
    const vec = await embedText(query);
    const pgvec = toPgVector(vec);

    const results = await sql`
      SELECT
        id, case_number, state, insurer, denial_reason,
        outcome, reasoning, full_text, source,
        1 - (embedding <=> ${pgvec}::vector) AS similarity
      FROM precedents
      WHERE embedding IS NOT NULL AND outcome = 'overturned'
      ORDER BY embedding <=> ${pgvec}::vector
      LIMIT 5
    `;

    if (results.length > 0) {
      log.info("Precedent vector search hit", {
        count: results.length,
        topSimilarity: results[0]?.similarity,
      });
      return results.map(rowToPrecedent);
    }
  } catch (err) {
    log.warn("Embedding search failed, falling back to ILIKE", { error: String(err) });
  }

  const fallback = await sql`
    SELECT
      id, case_number, state, insurer, denial_reason,
      outcome, reasoning, full_text, source
    FROM precedents
    WHERE outcome = 'overturned'
    AND (
      insurer ILIKE ${`%${classification.insurer}%`}
      OR denial_reason ILIKE ${`%${classification.denialReason.split(" ").slice(0, 3).join("%")}%`}
    )
    ORDER BY created_at DESC
    LIMIT 5
  `;

  return fallback.map(rowToPrecedent);
}

async function gatherSupportingTrials(
  classification: Classification,
  rawText: string,
): Promise<ClinicalTrial[]> {
  if (
    !isDrugDenial({
      caseType: classification.caseType,
      procedureCode: classification.procedureCode ?? undefined,
      denialReason: classification.denialReason,
    })
  ) {
    return [];
  }

  try {
    const query = buildQueryFromClassification({
      denialReason: classification.denialReason,
      procedureCode: classification.procedureCode ?? undefined,
      diagnosisCode: classification.diagnosisCode ?? undefined,
      rawText,
    });

    if (!query.term && !query.condition && !query.intervention) return [];

    const trials = await searchTrials({
      condition: query.condition,
      intervention: query.intervention,
      term: query.term,
      statusFilter: null,
      pageSize: 5,
    });

    log.info("Clinical trials matched", {
      count: trials.length,
      term: query.term,
      condition: query.condition,
      intervention: query.intervention,
    });
    return trials;
  } catch (err) {
    log.warn("ClinicalTrials.gov search failed", { error: String(err) });
    return [];
  }
}

function rowToPrecedent(r: Record<string, unknown>): Precedent {
  return {
    id: r.id as string,
    caseNumber: r.case_number as string,
    state: r.state as string,
    insurer: r.insurer as string,
    denialReason: r.denial_reason as string,
    outcome: r.outcome as "overturned" | "upheld" | "partial",
    reasoning: r.reasoning as string,
    fullText: r.full_text as string,
    source: r.source as string,
  };
}
