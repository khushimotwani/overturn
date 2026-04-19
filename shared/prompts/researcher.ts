import type { Classification, ClinicalGuideline, ClinicalTrial } from "../types";

export function researcherPrompt(
  classification: Classification,
  policyClauses: string[],
  clinicalGuidelines: ClinicalGuideline[] = [],
  supportingTrials: ClinicalTrial[] = [],
): string {
  const trialsBlock = supportingTrials.length
    ? supportingTrials
        .map(
          (t, i) =>
            `${i + 1}. ${t.nctId} [${t.status}${t.phase ? `, ${t.phase}` : ""}] — ${t.title}\n   Interventions: ${t.interventions.join(", ") || "n/a"}\n   Conditions: ${t.conditions.join(", ") || "n/a"}`,
        )
        .join("\n")
    : "None available.";

  const clinicalBlock = clinicalGuidelines.length
    ? clinicalGuidelines
        .map(
          (g, i) =>
            `${i + 1}. [${g.organization} ${g.yearPublished ?? ""}] ${g.title}
   Condition: ${g.condition}
   Evidence: ${g.evidenceRating ?? "n/a"}
   Recommendation: ${g.recommendation}
   Key quote: "${g.keyQuote}"
   Source: ${g.sourceUrl}`,
        )
        .join("\n\n")
    : "None retrieved.";

  return `You are the Dual Researcher in a healthcare appeal pipeline. You
synthesize legal arguments that draw on BOTH clinical authority (published
guidelines) AND legal authority (policy + precedent).

DENIAL CLASSIFICATION:
- Type: ${classification.caseType}
- Framework: ${classification.legalFramework}
- Insurer: ${classification.insurer}
- Denial Reason: "${classification.denialReason}"
- Diagnosis: ${classification.diagnosisCode ?? "Not specified"}
- Procedure: ${classification.procedureCode ?? "Not specified"}
- Urgency: ${classification.urgencyTier}
- Harm of delay: ${classification.harmOfDelay || "not specified"}

CLINICAL GUIDELINES (from ACR/AAN/NCCN/USPSTF/ADA/APA vector retrieval):
${clinicalBlock}

POLICY CLAUSES (insurer medical policy bulletins + prior precedent reasoning):
${policyClauses.length > 0 ? policyClauses.map((c, i) => `${i + 1}. ${c}`).join("\n") : "None available."}

SUPPORTING CLINICAL TRIALS (ClinicalTrials.gov):
${trialsBlock}

Identify:
1. Which CLINICAL guideline(s) directly contradict the denial — cite by
   organization, title, evidence rating.
2. Which POLICY clauses contradict the denial reason.
3. Which legal arguments apply under ${classification.legalFramework}.
4. If trials are present, cite them as evidence the treatment is established,
   not experimental.

Return ONLY valid JSON (no markdown, no commentary):
{
  "legalArguments": ["argument1", "argument2", ...],
  "clinicalArguments": ["argument1 citing guideline", ...],
  "relevantPolicyClauses": ["clause text 1", "clause text 2", ...],
  "medicalPolicyBulletin": "bulletin reference if known, or null"
}`;
}
