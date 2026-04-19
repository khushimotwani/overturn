export interface Case {
  id: string;
  user_id: string;
  type: string;
  status: string;
  adverse_action_doc: string;
  classification: Classification | null;
  research: Research | null;
  drafted_appeal_text: string | null;
  drafted_appeal_url?: string | null;
  submission_method: string | null;
  submitted_at: string | null;
  tracking_number: string | null;
  deadline: string | null;
  escalation_tier: string;
  resolved_at: string | null;
  recovered_amount: number | null;
  source_external_id?: string | null;
  urgency_tier?: "routine" | "urgent" | "emergent" | null;
  care_continuity_score?: number | null;
  time_to_treatment_days_saved?: number | null;
  pathway_actions?: CarePathwayResult | null;
  created_at: string;
  updated_at: string;
}

export interface PathwayAction {
  kind: string;
  title: string;
  detail: string;
  contactPhone?: string;
  contactUrl?: string;
  patientInstructions?: string;
  urgency: "routine" | "urgent" | "emergent";
}

export interface CarePathwayResult {
  urgency: "routine" | "urgent" | "emergent";
  actions: PathwayAction[];
  smsSent: boolean;
  summary: string;
}

export interface ClinicalGuideline {
  guidelineId: string;
  title: string;
  organization: string;
  yearPublished?: number | null;
  category?: string;
  condition?: string;
  icd10Codes?: string[];
  cptCodes?: string[];
  recommendation: string;
  evidenceRating?: string | null;
  keyQuote: string;
  sourceUrl: string;
}

export interface Classification {
  insurer: string;
  type?: string;
  caseType?: string;
  legalFramework: string;
  denialReason: string;
  deadline?: string | null;
  deadlineDate?: string | null;
  diagnosisCode?: string;
  procedureCode?: string;
  confidence: number;
  claimAmount?: number;
  reasoning?: string;
  urgencyTier?: "routine" | "urgent" | "emergent";
  harmOfDelay?: string | null;
  emergentCategory?: "insulin" | "chemo" | "oxygen" | "mental_health" | "other" | null;
  timeToTreatmentDaysSaved?: number | null;
}

export interface ClinicalTrial {
  nctId: string;
  title: string;
  status: string;
  phase?: string;
  conditions: string[];
  interventions: string[];
  briefSummary?: string;
  url: string;
}

export interface Precedent {
  caseNumber: string;
  state: string;
  insurer: string;
  outcome: string;
  reasoning: string;
}

export interface Research {
  precedents: Precedent[];
  relevantPolicyClauses: string[];
  medicalPolicyBulletin?: string;
  legalArguments: string[];
  clinicalArguments?: string[];
  clinicalGuidelines?: ClinicalGuideline[];
  supportingTrials?: ClinicalTrial[];
  verifiedReviewers?: VerifiedReviewer[];
}

export interface VerifiedReviewer {
  npi: string;
  firstName: string;
  lastName: string;
  credential?: string;
  taxonomyDesc?: string;
  state?: string;
  isPhysician: boolean;
  registryUrl: string;
  context: string;
}

export interface Stats {
  total_cases: number;
  won: number;
  lost: number;
  active: number;
  total_recovered: number;
}

export interface CaseEvent {
  id: string;
  case_id: string;
  agent_name: string;
  event_type: string;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface KnotTxPreview {
  id: string;
  merchant: string;
  date: string;
  amount: number;
  mcc: string;
  flaggedReason: string;
}

export interface SessionUser {
  id: string;
  email: string;
  displayName: string | null;
  onboardingComplete: boolean;
}

const API = "";

export class ApiError extends Error {
  status: number;
  constructor(status: number, msg: string) {
    super(msg);
    this.status = status;
  }
}

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    cache: "no-store",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new ApiError(res.status, text || `${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  // ── Auth ──
  me: () => json<{ user: SessionUser | null }>(`/api/auth/me`).then((r) => r.user),
  register: (email: string, password: string, displayName?: string) =>
    json<{ user: SessionUser }>(`/api/auth/register`, {
      method: "POST",
      body: JSON.stringify({ email, password, displayName }),
    }).then((r) => r.user),
  login: (email: string, password: string) =>
    json<{ user: SessionUser }>(`/api/auth/login`, {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }).then((r) => r.user),
  logout: () =>
    json<{ ok: boolean }>(`/api/auth/logout`, { method: "POST" }),
  forgotPassword: (email: string) =>
    json<{ ok: boolean }>(`/api/auth/forgot-password`, {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  resetPassword: (token: string, password: string) =>
    json<{ ok: boolean }>(`/api/auth/reset-password`, {
      method: "POST",
      body: JSON.stringify({ token, password }),
    }),

  // ── Cases ──
  listCases: () => json<{ cases: Case[] }>(`/api/cases`).then((r) => r.cases),
  getCase: (id: string) =>
    json<{ case: Case; events: CaseEvent[] }>(`/api/cases/${id}`),
  listEvents: (id: string) =>
    json<{ events: CaseEvent[] }>(`/api/cases/${id}/events`).then((r) => r.events),
  getStats: () => json<{ stats: Stats }>(`/api/stats`).then((r) => r.stats),
  ingest: (
    rawText: string,
    source: "manual" | "gmail" | "usps" | "knot" = "manual",
    sourceExternalId?: string,
  ) =>
    json<{ caseId: string; status: string }>(`/api/ingest`, {
      method: "POST",
      body: JSON.stringify({ rawText, source, sourceExternalId }),
    }),
  ingestPdf: async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`${API}/api/ingest/pdf`, {
      method: "POST",
      body: fd,
      cache: "no-store",
      credentials: "include",
    });
    if (!res.ok) throw new ApiError(res.status, await res.text());
    return (await res.json()) as {
      caseId: string;
      status: string;
      chars: number;
      filename: string;
    };
  },
  ingestUsps: async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`${API}/api/ingest/usps`, {
      method: "POST",
      body: fd,
      cache: "no-store",
      credentials: "include",
    });
    if (!res.ok) throw new ApiError(res.status, await res.text());
    return (await res.json()) as {
      caseId: string;
      status: string;
      chars: number;
      filename: string;
    };
  },
  processCase: (id: string) =>
    json<{
      caseId: string;
      classification: Classification;
      precedentCount: number;
      draftedAppealPreview: string;
    }>(`/api/cases/${id}/process`, { method: "POST" }),
  submitCase: (id: string, method = "certified_mail") =>
    json<{ caseId: string; trackingNumber: string | null; method: string }>(
      `/api/cases/${id}/submit`,
      { method: "POST", body: JSON.stringify({ method }) },
    ),
  updateDraft: (id: string, text: string) =>
    json<{ ok: boolean }>(`/api/cases/${id}/draft`, {
      method: "PUT",
      body: JSON.stringify({ text }),
    }),
  redraftCase: (id: string) =>
    json<{ ok: boolean; length?: number }>(`/api/cases/${id}/redraft`, {
      method: "POST",
    }),
  escalateCase: (id: string) =>
    json<{ caseId: string; newTier: string }>(`/api/cases/${id}/escalate`, {
      method: "POST",
    }),
  overturnCase: (id: string, opts?: { recoveredAmount?: number; note?: string }) =>
    json<{ overturned: boolean; recoveredAmount: number }>(
      `/api/cases/${id}/overturn`,
      { method: "POST", body: JSON.stringify(opts ?? {}) },
    ),
  upholdCase: (id: string, opts?: { reason?: string }) =>
    json<{ upheld: boolean }>(`/api/cases/${id}/uphold`, {
      method: "POST",
      body: JSON.stringify(opts ?? {}),
    }),
  fightAgain: (id: string) =>
    json<{ ok: boolean; newTier: string; draftedPreview?: string }>(
      `/api/cases/${id}/fight-again`,
      { method: "POST" },
    ),
  dropCase: (id: string) =>
    json<{ ok: boolean }>(`/api/cases/${id}/drop`, { method: "POST" }),
  knotSession: () =>
    json<{
      session: string;
      externalUserId: string;
      clientId: string | null;
      environment: string;
    }>(`/api/watchers/knot/session`, { method: "POST" }),
  knotLinkMerchant: (merchantId: number, merchantName?: string) =>
    json<{ ok: boolean }>(`/api/watchers/knot/link`, {
      method: "POST",
      body: JSON.stringify({ merchantId, merchantName }),
    }),
  knotMerchants: () =>
    json<{
      merchants: Array<{
        merchantId: number;
        merchantName: string | null;
        linkedAt: string;
        lastSyncedAt: string | null;
      }>;
    }>(`/api/watchers/knot/merchants`).then((r) => r.merchants),
  knotPreview: () =>
    json<{ transactions: KnotTxPreview[] }>(`/api/demo/knot/preview`).then(
      (r) => r.transactions,
    ),
  knotSimulate: (body: {
    merchant?: string;
    amount?: number;
    mcc?: string;
    reason?: string;
  } = {}) =>
    json<{ caseId: string; status: string; merchant: string; amount: number }>(
      `/api/demo/knot/simulate`,
      { method: "POST", body: JSON.stringify(body) },
    ),
  pollGmail: () =>
    json<{ processed: number }>(`/api/watchers/gmail/poll`, { method: "POST" }),
  pollKnot: () =>
    json<{ processed: number }>(`/api/watchers/knot/poll`, { method: "POST" }),

  // ── Onboarding ──
  completeOnboarding: (data: {
    policyText?: string;
    policyFileName?: string;
    connectedGmail?: boolean;
  }) =>
    json<{ ok: boolean }>(`/api/onboarding/complete`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // ── Settings ──
  getSettings: () =>
    json<{ settings: UserSettings }>(`/api/settings`).then((r) => r.settings),
  updateSettings: (data: {
    displayName?: string;
    notificationPrefs?: { email: boolean; approvals: boolean; escalations: boolean };
    policyText?: string;
    imessageHandle?: string;
    mailingAddress?: {
      fullName?: string | null;
      line1?: string | null;
      line2?: string | null;
      city?: string | null;
      state?: string | null;
      zip?: string | null;
    };
  }) =>
    json<{ settings: UserSettings }>(`/api/settings`, {
      method: "PUT",
      body: JSON.stringify(data),
    }).then((r) => r.settings),
  pollImessage: () =>
    json<{ processed: number; results: unknown[] }>(`/api/watchers/imessage/poll`, {
      method: "POST",
    }),
  ingestImessage: (msg: { messageId: string; from: string; text: string; date?: string; force?: boolean }) =>
    json<{ caseId: string | null; created: boolean; ingested: boolean; reason?: string }>(
      `/api/ingest/imessage`,
      { method: "POST", body: JSON.stringify(msg) },
    ),
};

export interface UserSettings {
  email: string;
  displayName: string | null;
  onboardingComplete: boolean;
  notificationPrefs: {
    email: boolean;
    approvals: boolean;
    escalations: boolean;
  };
  policyDocExcerpt: string | null;
  hasGmail: boolean;
  hasKnot: boolean;
  imessageHandle: string | null;
  lastLoginAt: string | null;
  mailingAddress: {
    fullName: string | null;
    line1: string | null;
    line2: string | null;
    city: string | null;
    state: string | null;
    zip: string | null;
  };
}

export function caseTypeLabel(type: string): string {
  return (
    {
      claim_denial: "Claim denial",
      prior_auth_rejection: "Prior auth rejection",
      surprise_bill: "Surprise bill",
      billing_error: "Billing error",
      collection: "Debt collection",
      prescription_denial: "Prescription denial",
    }[type] ?? type
  );
}

export function caseTypeShort(type: string): string {
  return (
    {
      claim_denial: "CD",
      prior_auth_rejection: "PA",
      surprise_bill: "SB",
      billing_error: "BE",
      collection: "DC",
      prescription_denial: "Rx",
    }[type] ?? "?"
  );
}

export function statusLabel(status: string): string {
  return status.replace(/_/g, " ");
}

export const PIPELINE_ORDER = [
  "detected",
  "classified",
  "researching",
  "researched",
  "drafting",
  "drafted",
  "pending_approval",
  "submitted",
  "awaiting_response",
];

export function statusIndex(status: string): number {
  const i = PIPELINE_ORDER.indexOf(status);
  return i === -1 ? 0 : i;
}

export function isTerminal(status: string): boolean {
  return (
    status === "resolved_won" ||
    status === "resolved_lost" ||
    status === "resolved_partial" ||
    status === "cancelled"
  );
}

export function formatCurrency(n: number | null | undefined, fraction = 0): string {
  if (n == null) return "—";
  const num = Number(n);
  if (!Number.isFinite(num)) return "—";
  return num.toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: fraction,
  });
}

export function caseTitle(c: Case): string {
  const name = c.classification?.insurer;
  if (name && name.toLowerCase() !== "unknown") return name;
  const firstLine = (c.adverse_action_doc ?? "")
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l.length > 4 && !/^dear\b/i.test(l));
  if (firstLine) return firstLine.slice(0, 48);
  return "Awaiting classification";
}
