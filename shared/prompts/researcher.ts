import type { Classification, ClinicalTrial } from "../types";

export function researcherPrompt(
  classification: Classification,
  policyClauses: string[],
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

  return `You are a healthcare policy researcher. Given the following denial classification and policy information, identify the strongest legal arguments for appeal.

DENIAL CLASSIFICATION:
- Type: ${classification.caseType}
- Framework: ${classification.legalFramework}
- Insurer: ${classification.insurer}
- Denial Reason: "${classification.denialReason}"
- Diagnosis: ${classification.diagnosisCode ?? "Not specified"}
- Procedure: ${classification.procedureCode ?? "Not specified"}

POLICY CLAUSES PROVIDED:
${policyClauses.length > 0 ? policyClauses.map((c, i) => `${i + 1}. ${c}`).join("\n") : "None available."}

SUPPORTING CLINICAL TRIALS (ClinicalTrials.gov):
${trialsBlock}

When trials are present, cite them as evidence the treatment is not "experimental" — established trials refute that basis for denial.

Identify:
1. Which policy clauses contradict the denial reason
2. Common successful arguments for this type of denial
3. Regulatory requirements the insurer may have violated
4. Key legal arguments organized by strength

Return as JSON:
{
  "legalArguments": ["argument1", "argument2", ...],
  "relevantPolicyClauses": ["clause text 1", "clause text 2", ...],
  "medicalPolicyBulletin": "bulletin reference if known, or null"
}`;
}
