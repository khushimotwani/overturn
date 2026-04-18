import { google } from "googleapis";
import type { gmail_v1 } from "googleapis";
import { config } from "./config";

export interface GmailCredentials {
  accessToken: string;
  refreshToken: string;
  expiryDate: number | null;
  scope?: string;
  tokenType?: string;
}

export interface GmailMessage {
  id: string;
  threadId: string;
  from: string;
  senderDomain: string;
  subject: string;
  receivedAt: string;
  snippet: string;
  plainText: string;
  attachmentFilenames: string[];
}

const GMAIL_SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.metadata",
];

function oauthClient() {
  if (!config.GMAIL_CLIENT_ID || !config.GMAIL_CLIENT_SECRET || !config.GMAIL_REDIRECT_URI) {
    throw new Error(
      "Gmail OAuth not configured. Set GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REDIRECT_URI in .env",
    );
  }
  return new google.auth.OAuth2(
    config.GMAIL_CLIENT_ID,
    config.GMAIL_CLIENT_SECRET,
    config.GMAIL_REDIRECT_URI,
  );
}

export function getGmailAuthUrl(userId: string): string {
  const client = oauthClient();
  return client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: GMAIL_SCOPES,
    state: userId,
  });
}

export async function exchangeGmailCode(code: string): Promise<GmailCredentials> {
  const client = oauthClient();
  const { tokens } = await client.getToken(code);
  if (!tokens.refresh_token) {
    throw new Error(
      "Gmail OAuth returned no refresh token. Revoke access at myaccount.google.com/permissions and retry with prompt=consent.",
    );
  }
  return {
    accessToken: tokens.access_token ?? "",
    refreshToken: tokens.refresh_token,
    expiryDate: tokens.expiry_date ?? null,
    scope: tokens.scope ?? undefined,
    tokenType: tokens.token_type ?? undefined,
  };
}

function clientForUser(creds: GmailCredentials): gmail_v1.Gmail {
  const client = oauthClient();
  client.setCredentials({
    access_token: creds.accessToken,
    refresh_token: creds.refreshToken,
    expiry_date: creds.expiryDate ?? undefined,
  });
  return google.gmail({ version: "v1", auth: client });
}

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

const DENIAL_KEYWORDS = [
  "denial",
  "denied",
  "not covered",
  "adverse benefit determination",
  "explanation of benefits",
  "prior authorization",
  "surprise bill",
  "balance bill",
];

function fromDomainQuery(): string {
  return INSURER_DOMAINS.map((d) => `from:${d}`).join(" OR ");
}

export async function listRecentInsurerMessageIds(
  creds: GmailCredentials,
  sinceUnixSeconds?: number,
  maxResults = 25,
): Promise<string[]> {
  const gmail = clientForUser(creds);
  const parts = [`(${fromDomainQuery()})`];
  if (sinceUnixSeconds) parts.push(`after:${sinceUnixSeconds}`);
  const q = parts.join(" ");

  const res = await gmail.users.messages.list({ userId: "me", q, maxResults });
  return (res.data.messages ?? []).map((m) => m.id as string);
}

function decodeBase64Url(data: string): string {
  const normalized = data.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(normalized, "base64").toString("utf-8");
}

function collectPlainText(payload: gmail_v1.Schema$MessagePart | undefined): string {
  if (!payload) return "";
  const chunks: string[] = [];
  const walk = (part: gmail_v1.Schema$MessagePart) => {
    const mime = part.mimeType ?? "";
    const data = part.body?.data;
    if (mime === "text/plain" && data) {
      chunks.push(decodeBase64Url(data));
    } else if (mime === "text/html" && data && chunks.length === 0) {
      chunks.push(decodeBase64Url(data).replace(/<[^>]+>/g, " "));
    }
    for (const child of part.parts ?? []) walk(child);
  };
  walk(payload);
  return chunks.join("\n").replace(/\s+\n/g, "\n").trim();
}

function collectAttachmentFilenames(payload: gmail_v1.Schema$MessagePart | undefined): string[] {
  const out: string[] = [];
  const walk = (part: gmail_v1.Schema$MessagePart) => {
    if (part.filename && part.filename.length > 0) out.push(part.filename);
    for (const child of part.parts ?? []) walk(child);
  };
  if (payload) walk(payload);
  return out;
}

export async function fetchGmailMessage(
  creds: GmailCredentials,
  messageId: string,
): Promise<GmailMessage | null> {
  const gmail = clientForUser(creds);
  const res = await gmail.users.messages.get({ userId: "me", id: messageId, format: "full" });
  const msg = res.data;
  if (!msg.payload) return null;

  const headers = msg.payload.headers ?? [];
  const getHeader = (name: string) =>
    headers.find((h) => (h.name ?? "").toLowerCase() === name)?.value ?? "";

  const from = getHeader("from");
  const subject = getHeader("subject");
  const internalDate = Number(msg.internalDate ?? Date.now());
  const senderDomain = from.match(/@([\w.-]+)/)?.[1]?.toLowerCase() ?? "";

  const plainText = collectPlainText(msg.payload);

  return {
    id: msg.id ?? messageId,
    threadId: msg.threadId ?? "",
    from,
    senderDomain,
    subject,
    receivedAt: new Date(internalDate).toISOString(),
    snippet: msg.snippet ?? "",
    plainText,
    attachmentFilenames: collectAttachmentFilenames(msg.payload),
  };
}

export function looksLikeDenial(msg: GmailMessage): boolean {
  const haystack = `${msg.subject}\n${msg.plainText}\n${msg.snippet}`.toLowerCase();
  return DENIAL_KEYWORDS.some((kw) => haystack.includes(kw));
}
