import type { Classification } from "../types";

export function researcherPrompt(classification: Classification, policyClauses: string[]): string {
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
