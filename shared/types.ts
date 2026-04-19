import { z } from "zod";

// ── Enums ──

export const CaseType = z.enum([
  "claim_denial",
  "prior_auth_rejection",
  "surprise_bill",
  "billing_error",
  "collection",
  "prescription_denial",
]);
export type CaseType = z.infer<typeof CaseType>;

export const CaseStatus = z.enum([
  "detected",
  "classified",
  "researching",
  "researched",
  "drafting",
  "drafted",
  "pending_approval",
  "submitting",
  "submitted",
  "awaiting_response",
  "escalating",
  "escalated",
  "resolved_won",
  "resolved_lost",
  "resolved_partial",
  "cancelled",
]);
export type CaseStatus = z.infer<typeof CaseStatus>;

export const LegalFramework = z.enum([
  "erisa",
  "no_surprises_act",
  "state_insurance_law",
  "fdcpa",
  "medicare",
  "medicaid",
]);
export type LegalFramework = z.infer<typeof LegalFramework>;

export const SubmissionMethod = z.enum([
  "certified_mail",
  "fax",
  "portal",
  "email",
]);
export type SubmissionMethod = z.infer<typeof SubmissionMethod>;

export const EscalationTier = z.enum([
  "none",
  "internal_appeal_level_2",
  "external_review",
  "state_insurance_commissioner",
  "state_attorney_general",
]);
export type EscalationTier = z.infer<typeof EscalationTier>;

// ── Core Schemas ──

export const UserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  gmailCredentials: z.string().nullable(),
  uspsCredentials: z.string().nullable(),
  knotUserId: z.string().nullable(),
  policyDocUrl: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type User = z.infer<typeof UserSchema>;

export const ClassificationSchema = z.object({
  caseType: CaseType,
  legalFramework: LegalFramework,
  // Surprise bills ingested via Knot may not have an insurer name yet; the
  // researcher backfills this later from the user's policy. Treat empty/null
  // as "unknown" rather than rejecting the classification outright.
  insurer: z
    .union([z.string(), z.null()])
    .transform((v) => v ?? "Unknown insurer"),
  diagnosisCode: z.string().nullish(),
  procedureCode: z.string().nullish(),
  denialReason: z.string(),
  claimAmount: z.number().nullish(),
  deadlineDate: z.string().nullish(), // ISO date
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
});
export type Classification = z.infer<typeof ClassificationSchema>;

export const PrecedentSchema = z.object({
  id: z.string().uuid(),
  caseNumber: z.string(),
  state: z.string(),
  insurer: z.string(),
  denialReason: z.string(),
  outcome: z.enum(["overturned", "upheld", "partial"]),
  reasoning: z.string(),
  fullText: z.string(),
  source: z.string(),
  similarity: z.number().optional(),
});
export type Precedent = z.infer<typeof PrecedentSchema>;

export const ClinicalTrialSchema = z.object({
  nctId: z.string(),
  title: z.string(),
  status: z.string(),
  phase: z.string().optional(),
  conditions: z.array(z.string()),
  interventions: z.array(z.string()),
  briefSummary: z.string().optional(),
  url: z.string(),
});
export type ClinicalTrial = z.infer<typeof ClinicalTrialSchema>;

export const VerifiedReviewerSchema = z.object({
  npi: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  credential: z.string().optional(),
  taxonomyDesc: z.string().optional(),
  state: z.string().optional(),
  isPhysician: z.boolean(),
  registryUrl: z.string(),
  context: z.string(),
});
export type VerifiedReviewer = z.infer<typeof VerifiedReviewerSchema>;

export const ResearchResultSchema = z.object({
  precedents: z.array(PrecedentSchema),
  relevantPolicyClauses: z.array(z.string()),
  medicalPolicyBulletin: z.string().nullish(),
  legalArguments: z.array(z.string()),
  supportingTrials: z.array(ClinicalTrialSchema).optional(),
  verifiedReviewers: z.array(VerifiedReviewerSchema).optional(),
});
export type ResearchResult = z.infer<typeof ResearchResultSchema>;

export const CaseSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  type: CaseType,
  status: CaseStatus,
  adverseActionDoc: z.string(), // raw text or URL of the denial/bill
  classification: ClassificationSchema.nullable(),
  research: ResearchResultSchema.nullable(),
  draftedAppealUrl: z.string().nullable(),
  draftedAppealText: z.string().nullable(),
  submissionMethod: SubmissionMethod.nullable(),
  submittedAt: z.date().nullable(),
  trackingNumber: z.string().nullable(),
  deadline: z.date().nullable(),
  escalationTier: EscalationTier,
  resolvedAt: z.date().nullable(),
  recoveredAmount: z.number().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type Case = z.infer<typeof CaseSchema>;

export const EventSchema = z.object({
  id: z.string().uuid(),
  caseId: z.string().uuid(),
  agentName: z.string(),
  eventType: z.string(),
  payload: z.record(z.unknown()),
  createdAt: z.date(),
});
export type CaseEvent = z.infer<typeof EventSchema>;

// ── API Schemas ──

export const AdverseActionCandidateSchema = z.object({
  source: z.enum(["gmail", "usps", "knot", "imessage"]),
  rawText: z.string(),
  senderDomain: z.string().optional(),
  receivedAt: z.string(),
  attachments: z.array(z.string()).optional(),
});
export type AdverseActionCandidate = z.infer<typeof AdverseActionCandidateSchema>;

export const AppealApprovalSchema = z.object({
  caseId: z.string().uuid(),
  approved: z.boolean(),
  preferredMethod: SubmissionMethod.optional(),
  userNotes: z.string().optional(),
});
export type AppealApproval = z.infer<typeof AppealApprovalSchema>;
