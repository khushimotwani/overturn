import type { Classification, Precedent } from "../types";

export interface DrafterPatient {
  email?: string | null;
  fullName?: string | null;
  denialDocument?: string | null;
  today?: string;
}

export function drafterPrompt(
  classification: Classification,
  precedents: Precedent[],
  policyClauses: string[],
  patient: DrafterPatient = {},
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

  const today =
    patient.today ??
    new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

  const senderName = patient.fullName?.trim() || patient.email || "The Member";
  const senderContact = patient.email ? `Email: ${patient.email}` : "";

  const denialExcerpt = (patient.denialDocument ?? "").slice(0, 4000);

  return `You are drafting a formal appeal letter on behalf of a PATIENT who is
SELF-REPRESENTED. You are NOT an attorney. Do not sign as an attorney. Do not
add a law firm letterhead, bar number, or "Esq." suffix.

CASE DETAILS:
- Type: ${classification.caseType}
- Legal Framework: ${classification.legalFramework}
- Insurer: ${classification.insurer}
- Denial Reason: "${classification.denialReason}"
- Diagnosis Code: ${classification.diagnosisCode ?? "Not specified"}
- Procedure Code: ${classification.procedureCode ?? "Not specified"}
- Claim Amount: ${classification.claimAmount ? `$${classification.claimAmount.toFixed(2)}` : "Not specified"}
- Appeal Deadline: ${classification.deadlineDate}

SENDER (the patient, in first person):
- Name: ${senderName}
${senderContact ? `- ${senderContact}` : ""}
- Today's date (use this on the letter): ${today}

ORIGINAL DENIAL / BILLING DOCUMENT (extract member name, member ID, claim
number, dates of service, and facility name from this text — do NOT invent):
<<<
${denialExcerpt || "(no original document text available — omit fields rather than invent them)"}
>>>

RELEVANT PRECEDENTS:
${precedentText || "No precedents found."}

APPLICABLE POLICY CLAUSES:
${clauseText || "No specific clauses identified."}

INSTRUCTIONS:
1. Write in FIRST PERSON as the patient. Sign with ${senderName}, not an attorney.
2. Use ${today} as the letter date. Never output "[Date of Submission]" or any
   square-bracket placeholder. If a value is unknown, OMIT that header line
   rather than writing "[Member Name]" or similar.
3. Pull member name, member ID, claim number, date of service, and facility
   from the ORIGINAL DENIAL text above. If a field truly is not in the source,
   drop that line — NEVER emit square-bracket placeholders.
4. Cite precedent case numbers, outcomes, and statutes:
   - ERISA: 29 U.S.C. § 1133, 29 C.F.R. § 2560.503-1
   - No Surprises Act: 42 U.S.C. § 300gg-111, § 300gg-131
   - State law where applicable.
5. Reference exact policy clause language if provided.
6. Request specific relief (claim payment, authorization, billing correction).
7. Note the appeal deadline and right to external review.
8. Firm, professional, non-adversarial tone.
9. Standard letter structure: date, insurer address, RE: line with the real
   member/claim info you extracted, body, relief requested, closing, signature.

Return the complete appeal letter text. Do NOT wrap in JSON. Do NOT include
ANY "[bracketed placeholder]" tokens — this is a hard requirement.`;
}
