import { config } from "./config";

// Thin client for Knot's Transaction API (development + production).
// Docs: https://docs.knotapi.com
//
// Real flow:
//   1. Backend POST /session/create → { session } token
//   2. Frontend hands token to Knot Link SDK; user links a merchant account
//   3. Backend POST /transactions/sync with { external_user_id, merchant_id }
//      → { transactions, next_cursor }
//
// No SDK — plain fetch with HTTP Basic (client_id:secret).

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

interface SyncResponse {
  merchant?: { id: number; name: string };
  transactions?: Array<{
    id?: string;
    external_id?: string;
    datetime?: string;
    date?: string;
    price?: { total?: number; currency?: string; sub_total?: number };
    total?: number;
    amount?: number | { value?: number; currency?: string };
    merchant?: { name?: string; category?: string; category_code?: string };
    description?: string;
    status?: string;
    order_status?: string;
    products?: Array<{ name?: string; description?: string; price?: { total?: number } }>;
  }>;
  next_cursor?: string | null;
}

function baseUrl(): string {
  return config.KNOT_ENV === "production"
    ? "https://production.knotapi.com"
    : "https://development.knotapi.com";
}

function authHeader(): string {
  if (config.KNOT_CLIENT_ID && config.KNOT_CLIENT_SECRET) {
    const basic = Buffer.from(
      `${config.KNOT_CLIENT_ID}:${config.KNOT_CLIENT_SECRET}`,
    ).toString("base64");
    return `Basic ${basic}`;
  }
  if (config.KNOT_API_KEY) {
    return `Bearer ${config.KNOT_API_KEY}`;
  }
  throw new Error(
    "Knot credentials missing. Set KNOT_CLIENT_ID + KNOT_CLIENT_SECRET (preferred) or KNOT_API_KEY in .env.",
  );
}

async function knotFetch<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(new URL(path, baseUrl()).toString(), {
    method: "POST",
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Knot API ${path} ${res.status}: ${text.slice(0, 400)}`);
  }
  return JSON.parse(text) as T;
}

// Create a Knot Link session. `type` is "transaction_link" for the
// Transaction API. The returned session token is passed to the Knot Link
// SDK on the frontend to open the auth iframe.
export async function createSession(
  externalUserId: string,
  type: "transaction_link" | "card_switcher" = "transaction_link",
): Promise<{ session: string }> {
  return knotFetch("/session/create", { type, external_user_id: externalUserId });
}

// Sync transactions for a linked merchant. merchant_id is assigned by Knot
// after the user completes the Link flow for that merchant.
export async function syncTransactions(
  externalUserId: string,
  merchantId: number,
  cursor?: string,
): Promise<{ merchant: { id: number; name: string }; transactions: KnotTransaction[]; nextCursor: string | null }> {
  const body: Record<string, unknown> = {
    external_user_id: externalUserId,
    merchant_id: merchantId,
    limit: 50,
  };
  if (cursor) body.cursor = cursor;

  const data = await knotFetch<SyncResponse>("/transactions/sync", body);
  const merchant = data.merchant ?? { id: merchantId, name: `Merchant ${merchantId}` };
  const rows = data.transactions ?? [];

  const transactions = rows.map((r) => {
    const amount =
      typeof r.amount === "number"
        ? r.amount
        : typeof r.amount === "object"
          ? (r.amount?.value ?? 0)
          : (r.price?.total ?? r.total ?? 0);
    const currency =
      typeof r.amount === "object" ? (r.amount?.currency ?? "USD") : (r.price?.currency ?? "USD");
    const description =
      r.description ??
      r.products?.map((p) => p.name).filter(Boolean).join(", ") ??
      undefined;
    return {
      id: r.id ?? r.external_id ?? crypto.randomUUID(),
      date: r.datetime ?? r.date ?? new Date().toISOString(),
      amount: Number(amount) || 0,
      currency,
      merchantName: r.merchant?.name ?? merchant.name,
      merchantCategoryCode: r.merchant?.category_code,
      description,
      status: r.order_status ?? r.status,
    } satisfies KnotTransaction;
  });

  return { merchant, transactions, nextCursor: data.next_cursor ?? null };
}

// Back-compat shim: earlier code called listTransactions(knotUserId).
// It now maps to syncing every merchant the user has linked. Callers
// should pass the list of merchant_ids from the DB.
export async function listTransactionsForMerchants(
  externalUserId: string,
  merchantIds: number[],
): Promise<KnotTransaction[]> {
  const out: KnotTransaction[] = [];
  for (const mid of merchantIds) {
    try {
      const { transactions } = await syncTransactions(externalUserId, mid);
      out.push(...transactions);
    } catch (err) {
      // One bad merchant should not abort the whole poll.
      console.warn(`[knot] sync failed for merchant ${mid}: ${String(err).slice(0, 160)}`);
    }
  }
  return out;
}

// MCCs that indicate medical services; source: ISO 18245 (commonly used by card networks).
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

export function isLikelySurpriseBill(tx: KnotTransaction): boolean {
  return isLikelyMedicalCharge(tx) && tx.amount >= 250;
}

export function formatAsIngestText(tx: KnotTransaction): string {
  return [
    `Flagged healthcare charge from Knot TransactionLink.`,
    ``,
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
