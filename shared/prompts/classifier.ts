export function classifierPrompt(denialText: string): string {
  return `You are a healthcare claims analyst specializing in insurance denial classification.

Analyze the following adverse healthcare action document and classify it.

DOCUMENT:
${denialText}

Determine:
1. **caseType**: One of: claim_denial, prior_auth_rejection, surprise_bill, billing_error, collection, prescription_denial
2. **legalFramework**: Which legal framework governs the appeal:
   - "erisa" — employer-sponsored health plans (most common)
   - "no_surprises_act" — out-of-network emergency care, balance billing
   - "state_insurance_law" — individual/marketplace plans
   - "fdcpa" — debt collection disputes
   - "medicare" — Medicare Advantage plans
   - "medicaid" — Medicaid plans
3. **insurer**: The insurance company name
4. **diagnosisCode**: ICD-10 code if mentioned
5. **procedureCode**: CPT code if mentioned
6. **denialReason**: The stated reason for denial (exact quote if possible)
7. **claimAmount**: Dollar amount if mentioned
8. **deadlineDate**: Calculate the appeal deadline as ISO date string based on:
   - ERISA: 180 days from denial date
   - State law: varies, default 60 days
   - No Surprises Act: 30 days for IDR
9. **confidence**: 0-1 confidence score
10. **reasoning**: Brief explanation of your classification logic

Return as JSON matching this exact structure:
{
  "caseType": string,
  "legalFramework": string,
  "insurer": string,
  "diagnosisCode": string | null,
  "procedureCode": string | null,
  "denialReason": string,
  "claimAmount": number | null,
  "deadlineDate": "YYYY-MM-DD",
  "confidence": number,
  "reasoning": string
}`;
}
