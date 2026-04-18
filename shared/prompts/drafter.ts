import type { Classification, Precedent } from "../types";

export function drafterPrompt(
  classification: Classification,
  precedents: Precedent[],
  policyClauses: string[],
  patientContext?: string,
): string {
  const precedentText = precedents
    .map(
      (p, i) =>
        `Precedent ${i + 1}: ${p.caseNumber} (${p.state}, ${p.outcome})
Insurer: ${p.insurer}
Denial Reason: ${p.denialReason}
Key Reasoning: ${p.reasoning}`,
    )
    .join("\n\n");

  const clauseText = policyClauses.map((c, i) => `Clause ${i + 1}: ${c}`).join("\n");

  return `You are a healthcare appeals attorney drafting a formal appeal letter.

CASE DETAILS:
- Type: ${classification.caseType}
- Legal Framework: ${classification.legalFramework}
- Insurer: ${classification.insurer}
- Denial Reason: "${classification.denialReason}"
- Diagnosis Code: ${classification.diagnosisCode ?? "Not specified"}
- Procedure Code: ${classification.procedureCode ?? "Not specified"}
- Claim Amount: ${classification.claimAmount ? `$${classification.claimAmount.toFixed(2)}` : "Not specified"}
- Appeal Deadline: ${classification.deadlineDate}
${patientContext ? `- Additional Context: ${patientContext}` : ""}

RELEVANT PRECEDENTS:
${precedentText || "No precedents found."}

APPLICABLE POLICY CLAUSES:
${clauseText || "No specific clauses identified."}

INSTRUCTIONS:
1. Draft a formal appeal letter appropriate for the ${classification.legalFramework.toUpperCase()} framework.
2. Cite specific precedent case numbers and outcomes.
3. Reference exact policy clause language where applicable.
4. Include all required statutory references:
   - ERISA: 29 U.S.C. § 1133, 29 C.F.R. § 2560.503-1
   - No Surprises Act: 42 U.S.C. § 300gg-111
   - State law: reference the specific state insurance code
5. Request specific relief (claim payment, authorization, billing correction).
6. Note the deadline and right to external review if denied again.
7. Use a professional, firm, but not adversarial tone.
8. Format with proper letter structure (date, addresses, re: line, body, closing).

Return the complete appeal letter text. Do NOT wrap in JSON — return the letter directly.`;
}
