// CMS NPPES NPI Registry lookup — public API, no key required.
// Docs: https://npiregistry.cms.hhs.gov/registry/help-api
//
// Used by the researcher to verify reviewer physicians cited in denial letters.
// If the insurer's medical director or peer reviewer has an NPI on file + active
// status + physician taxonomy code, we surface that as "Reviewer verified by CMS
// NPPES" in the appeal + case detail page. Fraudulent or unlicensed reviewers
// won't match — that itself is grounds for escalation.

const BASE = "https://npiregistry.cms.hhs.gov/api/";
const VERSION = "2.1";

export interface NpiAddress {
  address_1?: string;
  address_2?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  telephone_number?: string;
  address_purpose?: string;
}

export interface NpiTaxonomy {
  code: string;
  desc: string;
  license?: string;
  state?: string;
  primary: boolean;
  taxonomy_group?: string;
}

export interface NpiRecord {
  npi: string;
  firstName: string;
  lastName: string;
  credential?: string;
  status: string; // "A" = active, "D" = deactivated
  enumerationType: "NPI-1" | "NPI-2" | string; // NPI-1 = individual, NPI-2 = org
  primaryTaxonomy?: NpiTaxonomy;
  allTaxonomies: NpiTaxonomy[];
  addresses: NpiAddress[];
  isPhysician: boolean;
  registryUrl: string;
}

interface RawResult {
  number: number | string;
  enumeration_type?: string;
  basic?: {
    first_name?: string;
    last_name?: string;
    credential?: string;
    status?: string;
    organization_name?: string;
  };
  taxonomies?: Array<{
    code?: string;
    desc?: string;
    license?: string;
    state?: string;
    primary?: boolean;
    taxonomy_group?: string;
  }>;
  addresses?: NpiAddress[];
}

interface ApiResponse {
  result_count?: number;
  results?: RawResult[];
  Errors?: Array<{ description?: string }>;
}

interface SearchByNameOptions {
  firstName: string;
  lastName: string;
  state?: string;
  limit?: number;
}

export async function searchByName(opts: SearchByNameOptions): Promise<NpiRecord[]> {
  const url = new URL(BASE);
  url.searchParams.set("version", VERSION);
  url.searchParams.set("first_name", opts.firstName);
  url.searchParams.set("last_name", opts.lastName);
  if (opts.state) url.searchParams.set("state", opts.state);
  url.searchParams.set("limit", String(Math.min(opts.limit ?? 10, 200)));

  return fetchAndParse(url);
}

export async function searchByNpi(npi: string): Promise<NpiRecord | null> {
  const digits = npi.replace(/\D/g, "");
  if (digits.length !== 10) return null;
  const url = new URL(BASE);
  url.searchParams.set("version", VERSION);
  url.searchParams.set("number", digits);
  const results = await fetchAndParse(url);
  return results[0] ?? null;
}

async function fetchAndParse(url: URL): Promise<NpiRecord[]> {
  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) {
    throw new Error(`NPPES ${res.status}: ${await res.text()}`);
  }
  const data = (await res.json()) as ApiResponse;
  if (data.Errors && data.Errors.length > 0) {
    const msg = data.Errors.map((e) => e.description ?? "unknown").join("; ");
    throw new Error(`NPPES API error: ${msg}`);
  }
  return (data.results ?? []).map(toRecord).filter((r): r is NpiRecord => r !== null);
}

function toRecord(r: RawResult): NpiRecord | null {
  const npi = String(r.number ?? "").trim();
  if (!npi) return null;
  const taxonomies: NpiTaxonomy[] = (r.taxonomies ?? []).map((t) => ({
    code: t.code ?? "",
    desc: t.desc ?? "",
    license: t.license,
    state: t.state,
    primary: !!t.primary,
    taxonomy_group: t.taxonomy_group,
  }));
  const primary = taxonomies.find((t) => t.primary) ?? taxonomies[0];
  return {
    npi,
    firstName: r.basic?.first_name ?? "",
    lastName: r.basic?.last_name ?? r.basic?.organization_name ?? "",
    credential: r.basic?.credential,
    status: r.basic?.status ?? "",
    enumerationType: (r.enumeration_type as NpiRecord["enumerationType"]) ?? "NPI-1",
    primaryTaxonomy: primary,
    allTaxonomies: taxonomies,
    addresses: r.addresses ?? [],
    isPhysician: isPhysicianTaxonomy(primary?.code),
    registryUrl: `https://npiregistry.cms.hhs.gov/provider-view/${npi}`,
  };
}

// Physician taxonomy codes in NUCC start with "207" (Allopathic & Osteopathic
// Physicians). "208" is also physician (e.g. some pediatric subspecialties).
// Nurse practitioners / PAs / other non-MDs start with different prefixes.
export function isPhysicianTaxonomy(code?: string): boolean {
  if (!code) return false;
  return code.startsWith("207") || code.startsWith("208");
}

export function isLikelyPhysician(record: NpiRecord): boolean {
  if (record.enumerationType !== "NPI-1") return false;
  if (record.status && record.status !== "A") return false;
  return record.isPhysician;
}

// Pull candidate reviewer names from an adverse action letter. Insurers cite
// their reviewer like "Reviewed by Dr. John Smith, MD" or "Medical Director:
// Jane Doe, MD". We conservatively return capitalized name pairs preceded by
// common trigger phrases, then let NPPES filter out non-physicians.
const REVIEWER_PATTERNS: RegExp[] = [
  /(?:reviewed|review performed)\s+by[:\s]+(?:dr\.?\s+)?([A-Z][a-z]+)\s+([A-Z][a-z]+)/gi,
  /(?:medical director|peer reviewer|physician reviewer|reviewing (?:provider|physician))[:\s]+(?:dr\.?\s+)?([A-Z][a-z]+)\s+([A-Z][a-z]+)/gi,
  /(?:signed|sincerely|attending)[,:\s]+(?:dr\.?\s+)?([A-Z][a-z]+)\s+([A-Z][a-z]+),?\s*(?:m\.?d\.?|d\.?o\.?)/gi,
];

export interface ReviewerCandidate {
  firstName: string;
  lastName: string;
  context: string;
}

export function extractReviewerCandidates(text: string): ReviewerCandidate[] {
  const seen = new Set<string>();
  const out: ReviewerCandidate[] = [];
  for (const pattern of REVIEWER_PATTERNS) {
    // reset lastIndex for safety across repeated calls on the same regex literal
    pattern.lastIndex = 0;
    for (const m of text.matchAll(pattern)) {
      const first = m[1];
      const last = m[2];
      if (!first || !last) continue;
      const key = `${first.toLowerCase()}|${last.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const start = Math.max(0, m.index! - 20);
      const end = Math.min(text.length, (m.index ?? 0) + m[0].length + 20);
      out.push({
        firstName: first,
        lastName: last,
        context: text.slice(start, end).replace(/\s+/g, " ").trim(),
      });
      if (out.length >= 5) return out;
    }
  }
  return out;
}
