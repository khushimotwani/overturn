import type { ClinicalTrial } from "./types";

// ClinicalTrials.gov v2 REST API — public, no auth required.
// Docs: https://clinicaltrials.gov/data-api/api

const BASE = "https://clinicaltrials.gov/api/v2/studies";

interface ApiStudy {
  protocolSection?: {
    identificationModule?: {
      nctId?: string;
      briefTitle?: string;
      officialTitle?: string;
    };
    statusModule?: {
      overallStatus?: string;
    };
    conditionsModule?: {
      conditions?: string[];
    };
    designModule?: {
      phases?: string[];
    };
    armsInterventionsModule?: {
      interventions?: Array<{ name?: string; type?: string }>;
    };
    descriptionModule?: {
      briefSummary?: string;
    };
  };
}

interface ApiResponse {
  studies?: ApiStudy[];
}

interface SearchOptions {
  condition?: string;
  intervention?: string;
  term?: string;
  statusFilter?: "RECRUITING" | "ACTIVE_NOT_RECRUITING" | "COMPLETED" | null;
  pageSize?: number;
}

export async function searchTrials(opts: SearchOptions): Promise<ClinicalTrial[]> {
  const url = new URL(BASE);
  if (opts.condition) url.searchParams.set("query.cond", opts.condition);
  if (opts.intervention) url.searchParams.set("query.intr", opts.intervention);
  if (opts.term) url.searchParams.set("query.term", opts.term);
  url.searchParams.set("pageSize", String(opts.pageSize ?? 10));
  url.searchParams.set("format", "json");
  if (opts.statusFilter) {
    url.searchParams.set("filter.overallStatus", opts.statusFilter);
  }

  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
  });

  if (!res.ok) {
    throw new Error(`ClinicalTrials.gov ${res.status}: ${await res.text()}`);
  }

  const data = (await res.json()) as ApiResponse;
  return (data.studies ?? []).map(toTrial).filter((t): t is ClinicalTrial => t !== null);
}

function toTrial(s: ApiStudy): ClinicalTrial | null {
  const p = s.protocolSection;
  const nctId = p?.identificationModule?.nctId;
  if (!nctId) return null;

  const title =
    p?.identificationModule?.briefTitle ??
    p?.identificationModule?.officialTitle ??
    "Untitled study";

  return {
    nctId,
    title,
    status: p?.statusModule?.overallStatus ?? "UNKNOWN",
    phase: p?.designModule?.phases?.[0],
    conditions: p?.conditionsModule?.conditions ?? [],
    interventions: (p?.armsInterventionsModule?.interventions ?? [])
      .map((i) => i.name)
      .filter((n): n is string => typeof n === "string"),
    briefSummary: p?.descriptionModule?.briefSummary,
    url: `https://clinicaltrials.gov/study/${nctId}`,
  };
}

// Pick terms from a classification to feed the trial search.
export function buildQueryFromClassification(input: {
  denialReason: string;
  procedureCode?: string;
  diagnosisCode?: string;
  rawText?: string;
}): { condition?: string; intervention?: string; term: string } {
  const drug = extractDrugName(input.denialReason) ?? extractDrugName(input.rawText ?? "");
  const condition = input.diagnosisCode ?? extractCondition(input.rawText ?? input.denialReason);
  const term = [drug, condition, input.denialReason].filter(Boolean).join(" ").trim();
  return {
    condition: condition || undefined,
    intervention: drug || undefined,
    term,
  };
}

// Heuristic drug-name extraction: capitalized token ending in common drug suffixes.
const DRUG_SUFFIXES = /\b([A-Z][a-z]{2,}(mab|nib|tide|pril|vir|statin|olol|azole|cillin|zumab))\b/;
function extractDrugName(text: string): string | undefined {
  const match = text.match(DRUG_SUFFIXES);
  return match?.[0];
}

// Extremely light-weight condition extraction — pulls ICD-like codes
// or common condition phrases. Classifier's diagnosisCode is preferred when available.
const CONDITION_PATTERNS = [
  /\b(stage [IVX0-9]+ [a-z ]+ (cancer|carcinoma|lymphoma|sarcoma|leukemia))\b/i,
  /\b(metastatic [a-z ]+ (cancer|carcinoma))\b/i,
  /\b(multiple sclerosis|crohn's disease|ulcerative colitis|rheumatoid arthritis|psoriasis)\b/i,
];
function extractCondition(text: string): string | undefined {
  for (const re of CONDITION_PATTERNS) {
    const m = text.match(re);
    if (m) return m[0];
  }
  return undefined;
}

export function isDrugDenial(input: {
  caseType?: string;
  procedureCode?: string;
  denialReason: string;
}): boolean {
  if (input.caseType === "prescription_denial") return true;
  if (input.procedureCode?.startsWith("J")) return true; // HCPCS J-codes = injectable drugs
  const reason = input.denialReason.toLowerCase();
  return (
    reason.includes("experimental") ||
    reason.includes("investigational") ||
    reason.includes("off-label") ||
    reason.includes("not medically necessary for this drug")
  );
}
