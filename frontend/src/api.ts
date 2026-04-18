export interface Case {
  id: string;
  user_id: string;
  type: string;
  status: string;
  adverse_action_doc: string;
  classification: Classification | null;
  research: Research | null;
  drafted_appeal_text: string | null;
  submission_method: string | null;
  submitted_at: string | null;
  tracking_number: string | null;
  deadline: string | null;
  escalation_tier: string;
  resolved_at: string | null;
  recovered_amount: number | null;
  created_at: string;
  updated_at: string;
}

export interface Classification {
  insurer: string;
  type: string;
  legalFramework: string;
  denialReason: string;
  deadline: string | null;
  diagnosisCode?: string;
  procedureCode?: string;
  confidence: number;
}

export interface Research {
  precedents: Array<{
    caseNumber: string;
    state: string;
    insurer: string;
    outcome: string;
    reasoning: string;
  }>;
  relevantPolicyClauses: string[];
  medicalPolicyBulletin?: string;
  legalArguments: string[];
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

const API = "";

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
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

  getStats: (userId: string) =>
    json<{ stats: Stats }>(`/api/stats?userId=${userId}`).then((r) => r.stats),

  ingest: (userId: string, rawText: string) =>
    json<{ caseId: string; status: string }>(`/api/ingest`, {
      method: "POST",
      body: JSON.stringify({ userId, rawText, source: "manual" }),
    }),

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
};
