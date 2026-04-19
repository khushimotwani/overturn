import { sql } from "../../shared/db";
import { publishEvent } from "../../shared/events";
import {
  exchangeGmailCode,
  fetchGmailMessage,
  getGmailAuthUrl,
  listRecentInsurerMessageIds,
  looksLikeDenial,
  type GmailCredentials,
} from "../../shared/gmail";
import {
  formatAsIngestText,
  isLikelySurpriseBill,
  listTransactionsForMerchants,
} from "../../shared/knot";
import {
  formatAsIngestText as formatImessageAsIngestText,
  imessageHealthCheck,
  isLikelyInsurerMessage,
  listMessages as listImessageMessages,
  type IMessageRecord,
} from "../../shared/imessage";
import { createLogger } from "../../shared/logger";
import type { AdverseActionCandidate } from "../../shared/types";
import { AdverseActionCandidateSchema } from "../../shared/types";

const log = createLogger("watcher");

const INSURER_DOMAINS = [
  "anthem.com",
  "uhc.com",
  "unitedhealthcare.com",
  "aetna.com",
  "bcbs.com",
  "cigna.com",
  "humana.com",
  "kaiser.org",
  "centene.com",
  "molina.com",
  "evicore.com",
  "optum.com",
  "caremark.com",
  "express-scripts.com",
];

interface ManualIngestInput {
  userId: string;
  rawText: string;
  source?: string;
  sourceExternalId?: string;
}

async function createCaseWithDedup(input: {
  userId: string;
  rawText: string;
  source: "gmail" | "usps" | "knot" | "imessage";
  sourceExternalId?: string;
  senderDomain?: string;
  caseType?: "claim_denial" | "prior_auth_rejection" | "surprise_bill";
}): Promise<{ caseId: string; created: boolean }> {
  const caseType = input.caseType ?? "claim_denial";

  if (input.sourceExternalId) {
    const [existing] = await sql`
      SELECT id FROM cases
      WHERE user_id = ${input.userId} AND source_external_id = ${input.sourceExternalId}
      LIMIT 1
    `;
    if (existing) {
      return { caseId: existing.id as string, created: false };
    }
  }

  const [newCase] = await sql`
    INSERT INTO cases (user_id, type, status, adverse_action_doc, source_external_id)
    VALUES (${input.userId}, ${caseType}, 'detected', ${input.rawText}, ${input.sourceExternalId ?? null})
    RETURNING id
  `;

  const caseId = newCase!.id as string;

  const candidate: AdverseActionCandidate = {
    source: input.source,
    rawText: input.rawText,
    senderDomain: input.senderDomain,
    receivedAt: new Date().toISOString(),
  };
  AdverseActionCandidateSchema.parse(candidate);

  await sql`
    INSERT INTO events (case_id, agent_name, event_type, payload)
    VALUES (${caseId}, 'watcher', 'adverse_action_detected', ${JSON.stringify(candidate)})
  `;

  await publishEvent("adverse_action.detected", {
    caseId,
    userId: input.userId,
    candidate,
  });

  try {
    const { notifyCaseDetected } = await import("../../shared/email");
    await notifyCaseDetected(input.userId, caseId, input.senderDomain ?? null);
  } catch (err) {
    log.warn("notifyCaseDetected failed", { error: String(err) });
  }

  return { caseId, created: true };
}

export async function handleManualIngest(
  input: ManualIngestInput,
): Promise<{ caseId: string; status: string }> {
  const source = (input.source as "gmail" | "usps" | "knot" | "imessage") ?? "gmail";
  const { caseId } = await createCaseWithDedup({
    userId: input.userId,
    rawText: input.rawText,
    source,
    sourceExternalId: input.sourceExternalId,
  });

  log.info("Manual ingest processed", { caseId });

  return { caseId, status: "detected" };
}

// ── Gmail OAuth + polling ──

export function handleGmailAuthUrl(userId: string): { url: string } {
  return { url: getGmailAuthUrl(userId) };
}

export async function handleGmailCallback(input: {
  userId: string;
  code: string;
}): Promise<{ userId: string; connected: true }> {
  const creds = await exchangeGmailCode(input.code);

  await sql`
    UPDATE users
    SET gmail_credentials = ${JSON.stringify(creds)}::jsonb,
        updated_at = NOW()
    WHERE id = ${input.userId}
  `;

  log.info("Gmail OAuth credentials stored", { userId: input.userId });
  return { userId: input.userId, connected: true };
}

export async function handleGmailCheck(
  userId?: string,
): Promise<Array<{ caseId: string; messageId: string; created: boolean }>> {
  const users = userId
    ? await sql`SELECT id, gmail_credentials, gmail_last_polled_at FROM users WHERE id = ${userId} AND gmail_credentials IS NOT NULL`
    : await sql`SELECT id, gmail_credentials, gmail_last_polled_at FROM users WHERE gmail_credentials IS NOT NULL`;

  const created: Array<{ caseId: string; messageId: string; created: boolean }> = [];

  for (const u of users) {
    const creds = u.gmail_credentials as GmailCredentials;
    const lastPolled = u.gmail_last_polled_at as Date | null;
    const sinceUnix = lastPolled ? Math.floor(lastPolled.getTime() / 1000) : undefined;

    let ids: string[] = [];
    try {
      ids = await listRecentInsurerMessageIds(creds, sinceUnix);
    } catch (err) {
      log.error("Gmail list failed", { userId: u.id, error: String(err) });
      continue;
    }

    for (const id of ids) {
      try {
        const msg = await fetchGmailMessage(creds, id);
        if (!msg) continue;
        if (!INSURER_DOMAINS.some((d) => msg.senderDomain.endsWith(d))) continue;
        if (!looksLikeDenial(msg)) continue;

        const text = `From: ${msg.from}\nSubject: ${msg.subject}\nReceived: ${msg.receivedAt}\n\n${msg.plainText}`;
        const result = await createCaseWithDedup({
          userId: u.id as string,
          rawText: text,
          source: "gmail",
          sourceExternalId: `gmail:${msg.id}`,
          senderDomain: msg.senderDomain,
        });
        if (result.created) {
          created.push({ caseId: result.caseId, messageId: msg.id, created: true });
        }
      } catch (err) {
        log.warn("Gmail message fetch failed", { messageId: id, error: String(err) });
      }
    }

    await sql`UPDATE users SET gmail_last_polled_at = NOW() WHERE id = ${u.id}`;
  }

  log.info("Gmail poll complete", { usersChecked: users.length, created: created.length });
  return created;
}

// ── Knot transaction polling ──

export async function handleKnotCheck(
  userId?: string,
): Promise<Array<{ caseId: string; transactionId: string; amount: number }>> {
  const users = userId
    ? await sql`SELECT id, knot_user_id, knot_last_transaction_at FROM users WHERE id = ${userId} AND knot_user_id IS NOT NULL`
    : await sql`SELECT id, knot_user_id, knot_last_transaction_at FROM users WHERE knot_user_id IS NOT NULL`;

  const created: Array<{ caseId: string; transactionId: string; amount: number }> = [];

  for (const u of users) {
    const knotUserId = u.knot_user_id as string;
    const lastAt = u.knot_last_transaction_at as Date | null;

    const merchants = await sql<{ merchant_id: number }[]>`
      SELECT merchant_id FROM knot_linked_merchants WHERE user_id = ${u.id}
    `;
    const merchantIds = merchants.map((m) => Number(m.merchant_id));
    if (merchantIds.length === 0) {
      log.info("No linked Knot merchants for user; skipping", { userId: u.id });
      continue;
    }

    let txs;
    try {
      txs = await listTransactionsForMerchants(knotUserId, merchantIds);
    } catch (err) {
      log.error("Knot list failed", { userId: u.id, error: String(err) });
      continue;
    }

    let maxDate = lastAt ? lastAt.getTime() : 0;

    for (const tx of txs) {
      const txTime = new Date(tx.date).getTime();
      if (!Number.isNaN(txTime) && txTime > maxDate) maxDate = txTime;

      if (!isLikelySurpriseBill(tx)) continue;

      const result = await createCaseWithDedup({
        userId: u.id as string,
        rawText: formatAsIngestText(tx),
        source: "knot",
        sourceExternalId: `knot:${tx.id}`,
        caseType: "surprise_bill",
      });

      if (result.created) {
        created.push({ caseId: result.caseId, transactionId: tx.id, amount: tx.amount });
      }
    }

    if (maxDate > 0) {
      await sql`
        UPDATE users
        SET knot_last_transaction_at = ${new Date(maxDate).toISOString()}::timestamptz
        WHERE id = ${u.id}
      `;
    }
  }

  log.info("Knot poll complete", { usersChecked: users.length, created: created.length });
  return created;
}

export function isInsurerDomain(domain: string): boolean {
  return INSURER_DOMAINS.some((d) => domain.endsWith(d));
}

// ── iMessage ingest (via OpenClaw) ──

export interface ImessageIngestCandidate {
  externalId: string;
  receivedAt: string;
  from: string;
  preview: string;
  fromInsurer: boolean;
}

// Accepts a payload from either the /check/imessage poll route OR the
// /api/ingest/imessage webhook, which pass the normalized iMessage record
// directly so we don't depend on the openclaw daemon for webhook mode.
export async function handleImessageIngest(
  userId: string,
  msg: IMessageRecord,
  options: { force?: boolean } = {},
): Promise<{ caseId: string; created: boolean; ingested: boolean }> {
  if (!options.force && !isLikelyInsurerMessage(msg)) {
    return { caseId: "", created: false, ingested: false };
  }

  const sourceExternalId = `imessage:${msg.id}`;
  const result = await createCaseWithDedup({
    userId,
    rawText: formatImessageAsIngestText(msg),
    source: "imessage",
    sourceExternalId,
    senderDomain: msg.from,
  });

  return { caseId: result.caseId, created: result.created, ingested: true };
}

export async function handleImessageCheck(
  userId?: string,
): Promise<ImessageIngestCandidate[]> {
  const users = userId
    ? await sql`SELECT id, imessage_handle, imessage_last_message_at FROM users WHERE id = ${userId} AND imessage_handle IS NOT NULL`
    : await sql`SELECT id, imessage_handle, imessage_last_message_at FROM users WHERE imessage_handle IS NOT NULL`;

  if (users.length === 0) return [];

  if (!(await imessageHealthCheck())) {
    log.warn("OpenClaw gateway unreachable — iMessage poll skipped");
    return [];
  }

  const created: ImessageIngestCandidate[] = [];

  for (const u of users) {
    const handle = u.imessage_handle as string;
    const lastAt = u.imessage_last_message_at as Date | null;
    const sinceIso = lastAt?.toISOString();

    let messages: IMessageRecord[] = [];
    try {
      messages = await listImessageMessages(handle, { limit: 25 });
    } catch (err) {
      log.error("iMessage list failed", { userId: u.id, error: String(err) });
      continue;
    }

    // Openclaw's --after takes a provider id, not a timestamp. We filter
    // locally by date so behavior is consistent across bridges.
    const fresh = sinceIso
      ? messages.filter((m) => m.date > sinceIso)
      : messages;

    let maxDate = lastAt ? lastAt.getTime() : 0;

    for (const m of fresh) {
      const t = Date.parse(m.date);
      if (Number.isFinite(t) && t > maxDate) maxDate = t;

      const result = await handleImessageIngest(u.id as string, m);
      if (result.ingested && result.created) {
        created.push({
          externalId: m.id,
          receivedAt: m.date,
          from: m.from,
          preview: m.text.slice(0, 160),
          fromInsurer: isLikelyInsurerMessage(m),
        });
      }
    }

    if (maxDate > 0) {
      await sql`
        UPDATE users
        SET imessage_last_message_at = ${new Date(maxDate).toISOString()}::timestamptz
        WHERE id = ${u.id}
      `;
    }
  }

  log.info("iMessage poll complete", { usersChecked: users.length, created: created.length });
  return created;
}
