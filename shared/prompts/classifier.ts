export function classifierPrompt(denialText: string): string {
  return `You are the Triage Agent in a healthcare appeal pipeline. You triage
adverse healthcare actions (claim denials, prior authorization rejections,
billing errors, collection letters) on BOTH a clinical axis and a legal axis.

Read the document below and emit a structured triage.

DOCUMENT:
${denialText}

Determine:

1. **caseType** — One of: claim_denial, prior_auth_rejection, surprise_bill,
   billing_error, collection, prescription_denial.

2. **legalFramework** — Which legal regime governs the appeal:
   - "erisa" — employer-sponsored group health plan (most common)
   - "no_surprises_act" — out-of-network emergency / balance billing
   - "state_insurance_law" — individual / marketplace plans
   - "fdcpa" — debt collection disputes
   - "medicare" — Medicare Advantage
   - "medicaid" — Medicaid / CHIP

3. **insurer** — Insurance company name exactly as written.

4. **diagnosisCode** — ICD-10 code if stated OR inferable from condition (e.g.,
   "lumbar radiculopathy" → M54.16). Null if truly unknown.

5. **procedureCode** — CPT or HCPCS code for the denied service (e.g., lumbar
   MRI → 72148, insulin lispro → J1815). Null if unknown.

6. **denialReason** — Exact quoted reason from the letter.

7. **claimAmount** — Dollar amount if mentioned, else null.

8. **deadlineDate** — Appeal deadline (ISO YYYY-MM-DD):
   - ERISA: 180 days from denial date
   - No Surprises Act: 30 days for open negotiation / IDR
   - State law: default 60 days if not specified
   - Medicare Advantage: 60 days
   - FDCPA: 30 days from collection letter

9. **urgencyTier** — Clinical urgency of the DENIED care:
   - "emergent" — Delay poses imminent risk. Triggers: insulin refill, any
     chemotherapy / infusion drug (J-code J9xxx), supplemental oxygen (E0424,
     E0431, E0439), active suicidal ideation, emergency medication for severe
     chronic conditions, acute stroke workup, urgent surgical consult for
     life-threatening condition.
   - "urgent" — Delay causes meaningful harm within weeks. Triggers: imaging
     for suspected cancer / DVT / stroke, specialty-drug denial for chronic
     progressive disease, prior auth for biologics / disease-modifying
     therapy, dialysis access, post-op rehab gatekeeping.
   - "routine" — Elective / wellness / non-time-critical. Default.

10. **harmOfDelay** — ONE concrete, plain-language sentence describing the
    clinical consequence of the denial holding. Examples:
    - "6–14 week diagnostic delay; patient remains on tramadol and opioid
      exposure extends each week."
    - "Type 1 diabetic without insulin faces DKA within 24–72 hours."
    - "Missed chemotherapy cycle reduces tumor control probability ~3–5%
      per week of delay for adjuvant intent."
    Write the real sentence. Do not be generic.

11. **emergentCategory** — If urgency is emergent, classify:
    "insulin" | "chemo" | "oxygen" | "mental_health" | "other". Null otherwise.

12. **timeToTreatmentDaysSaved** — If the appeal succeeds, how many days of
    treatment delay are avoided vs. an unappealed denial that forces the
    patient onto the insurer's published turnaround. Integer, 0 if unknown.
    Typical values: emergent insulin 1–3, urgent imaging 30–60, routine 14–30.

13. **confidence** — 0–1 your overall confidence in this triage.

14. **reasoning** — Two short sentences explaining the urgency tier choice and
    the legal framework choice. Nothing else.

Return ONLY valid JSON matching this exact shape (no markdown, no commentary):
{
  "caseType": string,
  "legalFramework": string,
  "insurer": string,
  "diagnosisCode": string | null,
  "procedureCode": string | null,
  "denialReason": string,
  "claimAmount": number | null,
  "deadlineDate": "YYYY-MM-DD",
  "urgencyTier": "routine" | "urgent" | "emergent",
  "harmOfDelay": string,
  "emergentCategory": "insulin" | "chemo" | "oxygen" | "mental_health" | "other" | null,
  "timeToTreatmentDaysSaved": number,
  "confidence": number,
  "reasoning": string
}`;
}
