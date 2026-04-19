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
  extractReviewerCandidates,
  isLikelyPhysician,
  searchByName,
  type NpiRecord,
} from "../../shared/npi";
import {
  bulletinsAsPolicyClauses,
  findBulletins,
} from "../../shared/policy-bulletins";
import { researcherPrompt } from "../../shared/prompts/researcher";
import type {
  Classification,
  ClinicalGuideline,
  ClinicalTrial,
  Precedent,
  ResearchResult,
  VerifiedReviewer,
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

  // v2: Search clinical_guidelines in parallel — ACR/AAN/NCCN/USPSTF/ADA etc.
  // Dual-source retrieval is the core healthcare reframe.
  const clinicalGuidelines = await searchClinicalGuidelines(classification);

  // For drug/prescription denials, pull supporting clinical trials from ClinicalTrials.gov.
  const rawText = (caseRow.adverse_action_doc as string | null) ?? "";
  const supportingTrials = await gatherSupportingTrials(classification, rawText);

  // Verify reviewer names in the denial against CMS NPPES. A missing/deactivated
  // NPI for a named "medical director" is a tangible escalation lever — the
  // appeal letter can cite it explicitly.
  const verifiedReviewers = await verifyReviewers(rawText);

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

  // Use LLM to synthesize legal arguments (now with clinical authority in context)
  const llmResult = await complete({
    prompt: researcherPrompt(
      classification,
      [...bulletinClauses, ...precedentClauses],
      clinicalGuidelines,
      supportingTrials,
    ),
    model: "k2-think-v2",
    temperature: 0.2,
  });

  let legalArguments: string[] = [];
  let clinicalArguments: string[] = [];
  let relevantPolicyClauses: string[] = bulletinClauses;
  let medicalPolicyBulletin: string | undefined =
    matchedBulletins[0]?.id;

  try {
    const parsed = JSON.parse(llmResult.rawText);
    legalArguments = parsed.legalArguments ?? [];
    clinicalArguments = parsed.clinicalArguments ?? [];
    if (Array.isArray(parsed.relevantPolicyClauses) && parsed.relevantPolicyClauses.length > 0) {
      relevantPolicyClauses = parsed.relevantPolicyClauses;
    }
    medicalPolicyBulletin = parsed.medicalPolicyBulletin ?? medicalPolicyBulletin;
  } catch {
    legalArguments = [llmResult.rawText];
  }

  const research: ResearchResult = {
    precedents,
    clinicalGuidelines,
    relevantPolicyClauses,
    medicalPolicyBulletin,
    legalArguments,
    clinicalArguments,
    supportingTrials: supportingTrials.length > 0 ? supportingTrials : undefined,
    verifiedReviewers: verifiedReviewers.length > 0 ? verifiedReviewers : undefined,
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
      clinicalGuidelineCount: clinicalGuidelines.length,
      argumentCount: legalArguments.length,
      trialCount: supportingTrials.length,
      bulletinCount: matchedBulletins.length,
      reviewerCount: verifiedReviewers.length,
    })})
  `;

  await publishEvent("case.researched", {
    caseId,
    research,
  });

  log.info("Research complete", {
    caseId,
    precedents: precedents.length,
    clinicalGuidelines: clinicalGuidelines.length,
    arguments: legalArguments.length,
    trials: supportingTrials.length,
    reviewers: verifiedReviewers.length,
  });

  return { caseId, research };
}

async function verifyReviewers(rawText: string): Promise<VerifiedReviewer[]> {
  if (!rawText) return [];
  const candidates = extractReviewerCandidates(rawText);
  if (candidates.length === 0) return [];

  const verified: VerifiedReviewer[] = [];
  for (const c of candidates) {
    try {
      const results = await searchByName({
        firstName: c.firstName,
        lastName: c.lastName,
        limit: 5,
      });
      const hit = results.find(isLikelyPhysician) ?? results.find((r) => r.isPhysician);
      if (!hit) continue;
      verified.push(toVerifiedReviewer(hit, c.context));
    } catch (err) {
      log.warn("NPPES lookup failed", {
        firstName: c.firstName,
        lastName: c.lastName,
        error: String(err),
      });
    }
  }
  return verified;
}

function toVerifiedReviewer(record: NpiRecord, context: string): VerifiedReviewer {
  return {
    npi: record.npi,
    firstName: record.firstName,
    lastName: record.lastName,
    credential: record.credential,
    taxonomyDesc: record.primaryTaxonomy?.desc,
    state: record.primaryTaxonomy?.state ?? record.addresses[0]?.state,
    isPhysician: record.isPhysician,
    registryUrl: record.registryUrl,
    context,
  };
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

    // Prefer recruiting or active-not-recruiting Phase 2-4 trials. These are
    // the ones appeals can plausibly point to as "this is standard-of-care
    // under investigation, not experimental."
    const primary = await searchTrials({
      condition: query.condition,
      intervention: query.intervention,
      term: query.term,
      statusFilters: ["RECRUITING", "ACTIVE_NOT_RECRUITING"],
      phases: ["PHASE2", "PHASE3", "PHASE4"],
      pageSize: 5,
    });

    // If the insurer called the named drug "experimental," widen to its class
    // — trials for sibling molecules often carry the same evidence weight.
    let classTrials: ClinicalTrial[] = [];
    if (primary.length < 3 && query.interventionSynonyms.length > 0) {
      const synonymTerm = query.interventionSynonyms.slice(0, 3).join(" OR ");
      classTrials = await searchTrials({
        condition: query.condition,
        intervention: synonymTerm,
        term: [query.drugClass, query.condition].filter(Boolean).join(" "),
        statusFilters: ["RECRUITING", "ACTIVE_NOT_RECRUITING", "COMPLETED"],
        phases: ["PHASE3", "PHASE4"],
        pageSize: 3,
      });
    }

    const seen = new Set<string>();
    const merged: ClinicalTrial[] = [];
    for (const t of [...primary, ...classTrials]) {
      if (seen.has(t.nctId)) continue;
      seen.add(t.nctId);
      merged.push(t);
      if (merged.length >= 6) break;
    }

    log.info("Clinical trials matched", {
      count: merged.length,
      term: query.term,
      condition: query.condition,
      intervention: query.intervention,
      drugClass: query.drugClass,
      classFallback: classTrials.length > 0,
    });
    return merged;
  } catch (err) {
    log.warn("ClinicalTrials.gov search failed", { error: String(err) });
    return [];
  }
}

async function searchClinicalGuidelines(
  classification: Classification,
): Promise<ClinicalGuideline[]> {
  // Query blends codes + condition + denial reason so ICD-10/CPT drives recall
  // even when the LLM phrasing of denial reason varies.
  const query = [
    classification.diagnosisCode,
    classification.procedureCode,
    classification.denialReason,
    classification.harmOfDelay,
  ]
    .filter(Boolean)
    .join(" ");

  try {
    const vec = await embedText(query);
    const pgvec = toPgVector(vec);

    // First pass: exact ICD-10 / CPT code match bumps above pure vector distance.
    // This fixes cases where the denial reason dominates the embedding but the
    // guideline is keyed on the code.
    const exact = classification.procedureCode || classification.diagnosisCode
      ? await sql`
          SELECT
            id, guideline_id, title, organization, year_published, category,
            condition, icd10_codes, cpt_codes, recommendation, evidence_rating,
            key_quote, source_url,
            1 - (embedding <=> ${pgvec}::vector) AS similarity
          FROM clinical_guidelines
          WHERE
            (${classification.procedureCode ?? null} = ANY(cpt_codes))
            OR (${classification.diagnosisCode ?? null} = ANY(icd10_codes))
          ORDER BY embedding <=> ${pgvec}::vector
          LIMIT 3
        `
      : [];

    const vectorHits = await sql`
      SELECT
        id, guideline_id, title, organization, year_published, category,
        condition, icd10_codes, cpt_codes, recommendation, evidence_rating,
        key_quote, source_url,
        1 - (embedding <=> ${pgvec}::vector) AS similarity
      FROM clinical_guidelines
      WHERE embedding IS NOT NULL
      ORDER BY embedding <=> ${pgvec}::vector
      LIMIT 5
    `;

    const seen = new Set<string>();
    const merged: ClinicalGuideline[] = [];
    for (const row of [...exact, ...vectorHits]) {
      const id = row.id as string;
      if (seen.has(id)) continue;
      seen.add(id);
      merged.push(rowToClinicalGuideline(row));
      if (merged.length >= 3) break;
    }

    log.info("Clinical guideline retrieval", {
      count: merged.length,
      topSimilarity: merged[0]?.similarity,
      topTitle: merged[0]?.title,
    });
    return merged;
  } catch (err) {
    log.warn("Clinical guideline search failed", { error: String(err) });
    return [];
  }
}

function rowToClinicalGuideline(r: Record<string, unknown>): ClinicalGuideline {
  return {
    id: r.id as string,
    guidelineId: r.guideline_id as string,
    title: r.title as string,
    organization: r.organization as string,
    yearPublished: (r.year_published as number | null) ?? null,
    category: r.category as string,
    condition: r.condition as string,
    icd10Codes: (r.icd10_codes as string[]) ?? [],
    cptCodes: (r.cpt_codes as string[]) ?? [],
    recommendation: r.recommendation as string,
    evidenceRating: (r.evidence_rating as string | null) ?? null,
    keyQuote: r.key_quote as string,
    sourceUrl: r.source_url as string,
    similarity: r.similarity as number | undefined,
  };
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
