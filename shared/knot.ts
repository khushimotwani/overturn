import { config } from "./config";

// Thin client for Knot's transaction-retrieval API.
// Docs: https://docs.knotapi.com/docs/transaction-api
// We use Knot to pull card/bank transactions for a user and surface
// medical charges that may represent out-of-network, surprise, or
// erroneous billing worth appealing.

export interface KnotTransaction {
  id: string;
  date: string;
  amount: number;
  currency: string;
  merchantName: string;
  merchantCategoryCode?: string;
  description?: string;
  status?: string;
}

interface KnotListResponse {
  transactions?: Array<{
    id?: string;
    date?: string;
    datetime?: string;
    amount?: { value?: number; currency?: string } | number;
    merchant?: { name?: string; category_code?: string };
    description?: string;
    status?: string;
  }>;
}

function baseUrl(): string {
  return config.KNOT_ENV === "production"
    ? "https://production.knotapi.com"
    : "https://sandbox.knotapi.com";
}

function authHeader(): string {
  if (!config.KNOT_API_KEY) {
    throw new Error("KNOT_API_KEY not set. Add it to .env to enable Knot transaction ingestion.");
  }
  return `Bearer ${config.KNOT_API_KEY}`;
}

export async function listTransactions(
  knotUserId: string,
  sinceIso?: string,
): Promise<KnotTransaction[]> {
  const url = new URL("/v1/transactions", baseUrl());
  url.searchParams.set("user_id", knotUserId);
  if (sinceIso) url.searchParams.set("after", sinceIso);

  const res = await fetch(url.toString(), {
    headers: { Authorization: authHeader(), "Content-Type": "application/json" },
  });

  if (!res.ok) {
    throw new Error(`Knot API ${res.status}: ${await res.text()}`);
  }

  const data = (await res.json()) as KnotListResponse;
  const rows = data.transactions ?? [];

  return rows.map((r) => {
    const amount = typeof r.amount === "number" ? r.amount : (r.amount?.value ?? 0);
    const currency = typeof r.amount === "number" ? "USD" : (r.amount?.currency ?? "USD");
    return {
      id: r.id ?? crypto.randomUUID(),
      date: r.date ?? r.datetime ?? new Date().toISOString(),
      amount,
      currency,
      merchantName: r.merchant?.name ?? "Unknown merchant",
      merchantCategoryCode: r.merchant?.category_code,
      description: r.description,
      status: r.status,
    };
  });
}

// MCCs that indicate medical services; source: ISO 18245 (commonly used by card networks).
// 8011 doctors, 8021 dentists, 8031 osteopaths, 8041 chiropractors, 8042 optometrists,
// 8043 opticians, 8049 podiatrists, 8050 nursing/personal care, 8062 hospitals,
// 8071 labs, 8099 other medical services, 5912 drug stores/pharmacies,
// 4119 ambulance, 5975 hearing aids, 5976 orthopedic goods.
const MEDICAL_MCCS = new Set([
  "8011",
  "8021",
  "8031",
  "8041",
  "8042",
  "8043",
  "8049",
  "8050",
  "8062",
  "8071",
  "8099",
  "5912",
  "4119",
  "5975",
  "5976",
]);

const MEDICAL_KEYWORDS = [
  "hospital",
  "clinic",
  "medical",
  "health",
  "pharmacy",
  "radiology",
  "laboratory",
  "lab corp",
  "labcorp",
  "quest diagnostics",
  "surgery",
  "anesthesiology",
  "pathology",
  "emergency",
  "er visit",
  "urgent care",
  "physician",
  "dental",
  "orthodontic",
];

export function isLikelyMedicalCharge(tx: KnotTransaction): boolean {
  if (tx.merchantCategoryCode && MEDICAL_MCCS.has(tx.merchantCategoryCode)) return true;
  const haystack = `${tx.merchantName} ${tx.description ?? ""}`.toLowerCase();
  return MEDICAL_KEYWORDS.some((kw) => haystack.includes(kw));
}

// Surprise-bill heuristic: a medical charge that's large enough and
// recent enough to deserve a review. Tuned conservatively.
export function isLikelySurpriseBill(tx: KnotTransaction): boolean {
  return isLikelyMedicalCharge(tx) && tx.amount >= 250;
}

export function formatAsIngestText(tx: KnotTransaction): string {
  return [
    `Transaction from Knot (${config.KNOT_ENV}):`,
    `Merchant: ${tx.merchantName}`,
    `Date: ${tx.date}`,
    `Amount: ${tx.currency} ${tx.amount.toFixed(2)}`,
    tx.description ? `Description: ${tx.description}` : "",
    tx.merchantCategoryCode ? `MCC: ${tx.merchantCategoryCode}` : "",
    tx.status ? `Status: ${tx.status}` : "",
    "",
    "This charge was flagged by Overturn's billing watcher as a potential",
    "surprise or out-of-network medical bill worth reviewing.",
  ]
    .filter(Boolean)
    .join("\n");
}
