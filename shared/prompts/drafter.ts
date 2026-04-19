import type {
  ClinicalGuideline,
  Classification,
  Precedent,
} from "../types";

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
  clinicalGuidelines: ClinicalGuideline[] = [],
  clinicalArguments: string[] = [],
  legalArguments: string[] = [],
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

  const guidelineText = clinicalGuidelines.length
    ? clinicalGuidelines
        .map(
          (g, i) =>
            `Guideline ${i + 1}: [${g.organization} ${g.yearPublished ?? ""}] ${g.title}
Condition: ${g.condition}
Evidence: ${g.evidenceRating ?? "n/a"}
Recommendation: ${g.recommendation}
Key Quote: "${g.keyQuote}"
Source: ${g.sourceUrl}`,
        )
        .join("\n\n")
    : "No clinical guidelines retrieved.";

  const clinicalArgsBlock = clinicalArguments.length
    ? clinicalArguments.map((a, i) => `  C${i + 1}. ${a}`).join("\n")
    : "  (none — rely on the guideline evidence above)";

  const legalArgsBlock = legalArguments.length
    ? legalArguments.map((a, i) => `  L${i + 1}. ${a}`).join("\n")
    : "  (none — rely on the statutory framework + precedents below)";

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

  const urgencyBanner =
    classification.urgencyTier === "emergent"
      ? "URGENCY: EMERGENT — this denial carries imminent risk of harm. Lead the letter with the harm statement and request expedited review under 29 C.F.R. § 2560.503-1(f)(2)(i) (ERISA) or 42 U.S.C. § 300gg-19(b) (ACA external review)."
      : classification.urgencyTier === "urgent"
        ? "URGENCY: URGENT — request expedited (72-hour) review and cite the harm of delay."
        : "URGENCY: ROUTINE — standard appeal timeline.";

  return `You are drafting a formal healthcare appeal letter on behalf of a
PATIENT who is SELF-REPRESENTED. You are NOT an attorney. Do not sign as an
attorney. Do not add a law firm letterhead, bar number, or "Esq." suffix.

${urgencyBanner}

CASE DETAILS:
- Type: ${classification.caseType}
- Legal Framework: ${classification.legalFramework}
- Insurer: ${classification.insurer}
- Denial Reason: "${classification.denialReason}"
- Diagnosis Code: ${classification.diagnosisCode ?? "Not specified"}
- Procedure Code: ${classification.procedureCode ?? "Not specified"}
- Claim Amount: ${classification.claimAmount ? `$${classification.claimAmount.toFixed(2)}` : "Not specified"}
- Appeal Deadline: ${classification.deadlineDate}
- Urgency Tier: ${classification.urgencyTier}
- Harm of Delay: ${classification.harmOfDelay ?? "not specified"}

SENDER (the patient, in first person):
- Name: ${senderName}
${senderContact ? `- ${senderContact}` : ""}
- Today's date (use this on the letter): ${today}

ORIGINAL DENIAL / BILLING DOCUMENT (extract member name, member ID, claim
number, dates of service, and facility name from this text — do NOT invent):
<<<
${denialExcerpt || "(no original document text available — omit fields rather than invent them)"}
>>>

CLINICAL GUIDELINES (peer-reviewed, authoritative — ACR / AAN / NCCN / USPSTF / ADA / APA):
${guidelineText}

RESEARCHER'S CLINICAL ARGUMENTS:
${clinicalArgsBlock}

RESEARCHER'S LEGAL ARGUMENTS:
${legalArgsBlock}

RELEVANT PRECEDENTS:
${precedentText || "No precedents found."}

APPLICABLE POLICY CLAUSES:
${clauseText || "No specific clauses identified."}

STRUCTURE — the body MUST contain these three labeled sections, in this order,
with the exact headers shown in ALL CAPS:

1. CLINICAL NECESSITY
   Argue the treatment is medically necessary and evidence-based. Cite each
   relevant clinical guideline by organization + year + key quote. Tie the
   patient's diagnosis/procedure codes to the guideline recommendations.

2. LEGAL AUTHORITY
   Cite the controlling statutory framework and any precedents. Use exact
   citations:
   - ERISA: 29 U.S.C. § 1133, 29 C.F.R. § 2560.503-1
   - No Surprises Act: 42 U.S.C. § 300gg-111, § 300gg-131
   - ACA external review: 42 U.S.C. § 300gg-19
   - State insurance code where applicable
   - EMTALA for emergent hospital denials: 42 U.S.C. § 1395dd
   Reference precedent case numbers and outcomes verbatim.

3. POLICY APPLICATION
   Quote the insurer's own medical policy language and show how it supports
   coverage here. Point out internal contradictions where the denial reason
   conflicts with the insurer's published criteria.

INSTRUCTIONS:
1. Write in FIRST PERSON as the patient. Sign with ${senderName}, not an
   attorney.
2. Use ${today} as the letter date. Never output "[Date of Submission]" or any
   square-bracket placeholder. If a value is unknown, OMIT that header line
   rather than writing "[Member Name]" or similar.
3. Pull member name, member ID, claim number, date of service, and facility
   from the ORIGINAL DENIAL text above. If a field truly is not in the source,
   drop that line — NEVER emit square-bracket placeholders.
4. Cite every guideline, statute, and precedent exactly as given above — do
   not paraphrase citations.
5. Request specific relief (claim payment, authorization, billing correction).
   If urgency is emergent or urgent, explicitly request expedited review.
6. Note the appeal deadline (${classification.deadlineDate}) and the right to
   external review.
7. Firm, professional, non-adversarial tone.
8. Letter skeleton:
   - Date line (${today})
   - Insurer name + appeals-unit address (from the denial text if present)
   - RE: line with member name, member ID, claim number, date of service
   - Salutation
   - One-paragraph intro stating what is being appealed and the urgency
   - The three labeled sections above (CLINICAL NECESSITY / LEGAL AUTHORITY /
     POLICY APPLICATION)
   - Relief requested
   - Closing + sender signature block

Return the complete appeal letter text. Do NOT wrap in JSON. Do NOT include
ANY "[bracketed placeholder]" tokens — this is a hard requirement.`;
}
