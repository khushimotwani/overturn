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
  created_at: string;
  updated_at: string;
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
  supportingTrials?: ClinicalTrial[];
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

const API = "";

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status}: ${text}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  listCases: (userId: string) =>
    json<{ cases: Case[] }>(`/api/cases?userId=${userId}`).then((r) => r.cases),
  getCase: (id: string) =>
    json<{ case: Case; events: CaseEvent[] }>(`/api/cases/${id}`),
  listEvents: (id: string) =>
    json<{ events: CaseEvent[] }>(`/api/cases/${id}/events`).then((r) => r.events),
  getStats: (userId: string) =>
    json<{ stats: Stats }>(`/api/stats?userId=${userId}`).then((r) => r.stats),
  ingest: (
    userId: string,
    rawText: string,
    source: "manual" | "gmail" | "usps" | "knot" = "manual",
    sourceExternalId?: string,
  ) =>
    json<{ caseId: string; status: string }>(`/api/ingest`, {
      method: "POST",
      body: JSON.stringify({ userId, rawText, source, sourceExternalId }),
    }),
  ingestPdf: async (userId: string, file: File) => {
    const fd = new FormData();
    fd.append("userId", userId);
    fd.append("file", file);
    const res = await fetch(`${API}/api/ingest/pdf`, {
      method: "POST",
      body: fd,
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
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
  escalateCase: (id: string) =>
    json<{ caseId: string; newTier: string }>(`/api/cases/${id}/escalate`, {
      method: "POST",
    }),
  knotPreview: (userId: string) =>
    json<{ transactions: KnotTxPreview[] }>(
      `/api/demo/knot/preview?userId=${userId}`,
    ).then((r) => r.transactions),
  pollGmail: (userId: string) =>
    json<{ processed: number }>(`/api/watchers/gmail/poll?userId=${userId}`, {
      method: "POST",
    }),
  pollKnot: (userId: string) =>
    json<{ processed: number }>(`/api/watchers/knot/poll?userId=${userId}`, {
      method: "POST",
    }),
};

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
