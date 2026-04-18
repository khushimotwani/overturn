import { spawn } from "bun";
import { createLogger } from "./logger";

const log = createLogger("imessage");

// iMessage ingest via OpenClaw CLI. Users forward insurer denial messages
// (screenshots, forwarded emails, text) to an Overturn-owned iMessage
// handle; openclaw exposes them via `openclaw message read` and we pull
// them into the watcher ingest pipeline.
//
// Gateway install: `bun add -g openclaw@latest && openclaw onboard --install-daemon --accept-risk`.
// iMessage channel is auto-wired on macOS via openclaw's bluebubbles/imessage
// provider — users run `openclaw channels login --channel imessage` once.
//
// Docs: https://docs.openclaw.ai/cli/message

export interface IMessageRecord {
  id: string;
  date: string; // ISO 8601
  from: string; // sender handle (phone / email)
  text: string;
  attachments?: { name: string; mimeType?: string; url?: string }[];
}

interface OpenClawReadResponse {
  messages?: Array<{
    id?: string;
    messageId?: string;
    guid?: string;
    date?: string;
    datetime?: string;
    timestamp?: string;
    from?: string;
    sender?: string;
    handle?: string;
    text?: string;
    body?: string;
    attachments?: Array<{ name?: string; filename?: string; mimeType?: string; url?: string }>;
  }>;
  payload?: OpenClawReadResponse;
}

async function runOpenClawJson(args: string[], timeoutMs = 20_000): Promise<unknown> {
  const proc = spawn({
    cmd: ["openclaw", ...args, "--json"],
    stdout: "pipe",
    stderr: "pipe",
    timeout: timeoutMs,
  });

  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);

  if (exitCode !== 0) {
    throw new Error(
      `openclaw ${args[0]} failed (exit ${exitCode}): ${stderr || "<no stderr>"}. Run \`openclaw channels login --channel imessage\` and confirm the daemon is running.`,
    );
  }

  try {
    return JSON.parse(stdout);
  } catch (err) {
    throw new Error(`openclaw returned non-JSON output: ${(err as Error).message}`);
  }
}

function normalizeMessages(raw: OpenClawReadResponse): IMessageRecord[] {
  const rows = raw.messages ?? raw.payload?.messages ?? [];
  return rows.map((r) => ({
    id: r.id ?? r.messageId ?? r.guid ?? crypto.randomUUID(),
    date: r.date ?? r.datetime ?? r.timestamp ?? new Date().toISOString(),
    from: r.from ?? r.sender ?? r.handle ?? "unknown",
    text: r.text ?? r.body ?? "",
    attachments: (r.attachments ?? []).map((a) => ({
      name: a.name ?? a.filename ?? "attachment",
      mimeType: a.mimeType,
      url: a.url,
    })),
  }));
}

export async function listMessages(
  handle: string,
  options: { sinceId?: string; limit?: number } = {},
): Promise<IMessageRecord[]> {
  const args = [
    "message",
    "read",
    "--channel",
    "imessage",
    "--target",
    handle,
    "--limit",
    String(options.limit ?? 50),
  ];
  if (options.sinceId) {
    args.push("--after", options.sinceId);
  }

  log.info("Reading iMessage inbox", { handle, sinceId: options.sinceId });
  const raw = (await runOpenClawJson(args)) as OpenClawReadResponse;
  return normalizeMessages(raw);
}

export async function sendMessage(handle: string, text: string): Promise<void> {
  const args = [
    "message",
    "send",
    "--channel",
    "imessage",
    "--target",
    handle,
    "--message",
    text,
  ];
  log.info("Sending iMessage", { handle });
  await runOpenClawJson(args);
}

export async function imessageHealthCheck(): Promise<boolean> {
  try {
    const response = await fetch("http://127.0.0.1:18789", { signal: AbortSignal.timeout(2000) });
    return response.status < 500;
  } catch {
    return false;
  }
}

// Conservative denial / insurer-signal classifier for filtering inbound
// iMessage text before we spend LLM tokens. Liberal on recall (false
// positives are cheap — classifier agent will filter them), tight on
// "obviously not healthcare" to keep the noise floor reasonable.
const INSURER_KEYWORDS = [
  "denied",
  "denial",
  "not covered",
  "coverage denial",
  "appeal",
  "prior authorization",
  "pre-authorization",
  "preauth",
  "claim rejected",
  "claim denied",
  "explanation of benefits",
  "eob",
  "out-of-network",
  "balance billing",
  "surprise bill",
  "overbilled",
  "step therapy",
  "medical necessity",
  "not medically necessary",
  "adverse benefit determination",
  "external review",
  "utilization review",
];

const INSURER_DOMAINS = [
  "uhc.com",
  "unitedhealthcare.com",
  "anthem.com",
  "cigna.com",
  "aetna.com",
  "bcbs",
  "humana.com",
  "kaiserpermanente.org",
  "healthnet.com",
  "centene.com",
];

export function isLikelyInsurerMessage(msg: IMessageRecord): boolean {
  const haystack = `${msg.from} ${msg.text}`.toLowerCase();
  if (INSURER_DOMAINS.some((d) => haystack.includes(d))) return true;
  return INSURER_KEYWORDS.some((kw) => haystack.includes(kw));
}

export function formatAsIngestText(msg: IMessageRecord): string {
  return [
    "Forwarded to Overturn via iMessage:",
    `From: ${msg.from}`,
    `Date: ${msg.date}`,
    msg.attachments && msg.attachments.length > 0
      ? `Attachments: ${msg.attachments.map((a) => a.name).join(", ")}`
      : "",
    "",
    msg.text,
  ]
    .filter(Boolean)
    .join("\n");
}
