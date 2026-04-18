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
  // Comma-separated list for filter.overallStatus, e.g. "RECRUITING,ACTIVE_NOT_RECRUITING".
  statusFilters?: Array<"RECRUITING" | "ACTIVE_NOT_RECRUITING" | "COMPLETED">;
  // Phases to keep (e.g. ["PHASE2", "PHASE3"]). Applied client-side since the
  // v2 API doesn't expose a phase filter param in query.* form.
  phases?: Array<"PHASE1" | "PHASE2" | "PHASE3" | "PHASE4">;
  pageSize?: number;
}

export async function searchTrials(opts: SearchOptions): Promise<ClinicalTrial[]> {
  const url = new URL(BASE);
  if (opts.condition) url.searchParams.set("query.cond", opts.condition);
  if (opts.intervention) url.searchParams.set("query.intr", opts.intervention);
  if (opts.term) url.searchParams.set("query.term", opts.term);
  url.searchParams.set("pageSize", String(opts.pageSize ?? 10));
  url.searchParams.set("format", "json");
  if (opts.statusFilters && opts.statusFilters.length > 0) {
    url.searchParams.set("filter.overallStatus", opts.statusFilters.join(","));
  } else if (opts.statusFilter) {
    url.searchParams.set("filter.overallStatus", opts.statusFilter);
  }

  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new Error(`ClinicalTrials.gov ${res.status}: ${await res.text()}`);
  }

  const data = (await res.json()) as ApiResponse;
  let trials = (data.studies ?? []).map(toTrial).filter((t): t is ClinicalTrial => t !== null);

  if (opts.phases && opts.phases.length > 0) {
    const wanted = new Set(opts.phases.map((p) => p.toUpperCase()));
    trials = trials.filter((t) => !t.phase || wanted.has(t.phase.toUpperCase()));
  }

  return trials;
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
}): {
  condition?: string;
  intervention?: string;
  term: string;
  drugClass?: string;
  interventionSynonyms: string[];
} {
  const drug = extractDrugName(input.denialReason) ?? extractDrugName(input.rawText ?? "");
  const condition = input.diagnosisCode ?? extractCondition(input.rawText ?? input.denialReason);
  const drugClass = drug ? inferDrugClass(resolveGeneric(drug)) : undefined;
  const interventionSynonyms = drugClass ? DRUG_CLASS_SYNONYMS[drugClass] ?? [] : [];
  const term = [drug, condition, drugClass, input.denialReason]
    .filter((x): x is string => Boolean(x))
    .join(" ")
    .trim();
  return {
    condition: condition || undefined,
    intervention: drug || undefined,
    drugClass,
    interventionSynonyms,
    term,
  };
}

// Map a drug suffix to its mechanism-of-action class. Lets us widen a search
// from "Humira failed" to the whole anti-TNF class, so trials for Enbrel /
// Remicade / Cimzia also surface when they share the same evidence base.
export function inferDrugClass(drug: string): string | undefined {
  const d = drug.toLowerCase();
  if (d.endsWith("mab") || d.endsWith("zumab")) {
    if (["adalimumab", "infliximab", "certolizumab", "golimumab", "etanercept"].some((x) => d.startsWith(x))) {
      return "anti-TNF";
    }
    if (["pembrolizumab", "nivolumab", "atezolizumab", "durvalumab", "cemiplimab", "ipilimumab"].some((x) => d.startsWith(x))) {
      return "checkpoint inhibitor";
    }
    if (["rituximab", "obinutuzumab"].some((x) => d.startsWith(x))) {
      return "anti-CD20";
    }
    if (["trastuzumab", "pertuzumab"].some((x) => d.startsWith(x))) {
      return "anti-HER2";
    }
    if (["dupilumab", "omalizumab"].some((x) => d.startsWith(x))) {
      return "biologic immunomodulator";
    }
    return "monoclonal antibody";
  }
  if (d.endsWith("nib")) return "kinase inhibitor";
  if (d.endsWith("tide")) return "GLP-1 agonist";
  if (d.endsWith("statin")) return "statin";
  if (d.endsWith("pril")) return "ACE inhibitor";
  if (d.endsWith("olol")) return "beta blocker";
  return undefined;
}

// Alternative molecule names to query in parallel when the named drug fails.
const DRUG_CLASS_SYNONYMS: Record<string, string[]> = {
  "anti-TNF": ["adalimumab", "infliximab", "etanercept", "certolizumab", "golimumab"],
  "checkpoint inhibitor": ["pembrolizumab", "nivolumab", "atezolizumab", "durvalumab"],
  "anti-CD20": ["rituximab", "obinutuzumab", "ocrelizumab"],
  "anti-HER2": ["trastuzumab", "pertuzumab"],
  "biologic immunomodulator": ["dupilumab", "omalizumab", "mepolizumab"],
  "GLP-1 agonist": ["semaglutide", "liraglutide", "tirzepatide"],
  "kinase inhibitor": ["imatinib", "dasatinib", "nilotinib"],
};

// Heuristic drug-name extraction: token ending in common drug suffixes.
// Case-insensitive so lowercase mentions in EOB text still hit ("adalimumab 40mg").
const DRUG_SUFFIXES = /\b([A-Za-z]{3,}(?:mab|nib|tide|pril|vir|statin|olol|azole|cillin|zumab))\b/i;
// Common brand-name drugs that won't match a suffix rule. Kept short — this is
// best-effort; the researcher still works when the drug name isn't extracted.
const BRAND_NAME_DRUGS = [
  "humira", "enbrel", "remicade", "cimzia", "simponi", "stelara",
  "keytruda", "opdivo", "tecentriq", "imfinzi",
  "rituxan", "ocrevus", "herceptin", "perjeta",
  "ozempic", "wegovy", "mounjaro",
  "dupixent", "xolair",
];
function extractDrugName(text: string): string | undefined {
  const match = text.match(DRUG_SUFFIXES);
  if (match) {
    const hit = match[0];
    return hit.charAt(0).toUpperCase() + hit.slice(1).toLowerCase();
  }
  const lower = text.toLowerCase();
  for (const brand of BRAND_NAME_DRUGS) {
    if (lower.includes(brand)) {
      return brand.charAt(0).toUpperCase() + brand.slice(1);
    }
  }
  return undefined;
}

// Map brand names to generic names that the class-inference logic knows about.
const BRAND_TO_GENERIC: Record<string, string> = {
  humira: "adalimumab",
  enbrel: "etanercept",
  remicade: "infliximab",
  cimzia: "certolizumab",
  simponi: "golimumab",
  keytruda: "pembrolizumab",
  opdivo: "nivolumab",
  tecentriq: "atezolizumab",
  imfinzi: "durvalumab",
  rituxan: "rituximab",
  ocrevus: "ocrelizumab",
  herceptin: "trastuzumab",
  perjeta: "pertuzumab",
  ozempic: "semaglutide",
  wegovy: "semaglutide",
  mounjaro: "tirzepatide",
  dupixent: "dupilumab",
  xolair: "omalizumab",
};

function resolveGeneric(drug: string): string {
  const lower = drug.toLowerCase();
  return BRAND_TO_GENERIC[lower] ?? lower;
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
