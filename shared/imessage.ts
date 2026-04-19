import { Spectrum, type SpectrumInstance } from "spectrum-ts";
import { imessage } from "spectrum-ts/providers/imessage";
import { config } from "./config";
import { createLogger } from "./logger";

const log = createLogger("imessage");

// iMessage ingest is powered by Photon Spectrum (https://photon.codes/spectrum).
// Spectrum is gRPC-streaming — there is no REST "list messages" endpoint — so
// we keep one SpectrumInstance connected for the life of the watcher process
// and buffer inbound messages in memory. The HTTP `/check/imessage` route
// drains the buffer via `listMessages(handle, …)`, preserving the original
// polling contract so the ingest pipeline doesn't care that the transport
// switched from OpenClaw to Spectrum.

export interface IMessageRecord {
  id: string;
  date: string; // ISO 8601
  from: string; // sender handle (phone / email)
  text: string;
  attachments?: { name: string; mimeType?: string; url?: string }[];
  spaceId?: string;
}

const BUFFER_CAP = 500;
const buffer: IMessageRecord[] = [];
let spectrumApp: SpectrumInstance | null = null;
let startPromise: Promise<void> | null = null;
let streamRunning = false;
const spaceByUser = new Map<string, string>();

function pushMessage(msg: IMessageRecord): void {
  buffer.push(msg);
  if (msg.spaceId && msg.from) {
    spaceByUser.set(msg.from.toLowerCase(), msg.spaceId);
  }
  while (buffer.length > BUFFER_CAP) buffer.shift();
}

function extractContent(message: { content: unknown }): {
  text: string;
  attachments: IMessageRecord["attachments"];
} {
  const parts = Array.isArray(message.content)
    ? (message.content as Array<Record<string, unknown>>)
    : [];
  const texts: string[] = [];
  const attachments: IMessageRecord["attachments"] = [];
  for (const part of parts) {
    const type = part?.type as string | undefined;
    if (type === "text") {
      const t = (part.text ?? part.value ?? "") as unknown;
      if (typeof t === "string") texts.push(t);
    } else if (type === "attachment") {
      attachments.push({
        name: String(part.name ?? part.filename ?? "attachment"),
        mimeType: typeof part.mimeType === "string" ? part.mimeType : undefined,
        url: typeof part.url === "string" ? part.url : undefined,
      });
    }
  }
  return { text: texts.join("\n").trim(), attachments };
}

async function runStream(app: SpectrumInstance): Promise<void> {
  streamRunning = true;
  try {
    for await (const [space, message] of app.messages) {
      const { text, attachments } = extractContent(
        message as unknown as { content: unknown },
      );
      const raw = message as unknown as {
        id?: string;
        messageId?: string;
        date?: string;
        createdAt?: string;
        user?: { id?: string };
        sender?: { id?: string };
      };
      const record: IMessageRecord = {
        id: raw.id ?? raw.messageId ?? crypto.randomUUID(),
        date: raw.date ?? raw.createdAt ?? new Date().toISOString(),
        from: raw.user?.id ?? raw.sender?.id ?? "unknown",
        text,
        attachments: attachments && attachments.length > 0 ? attachments : undefined,
        spaceId: (space as { id?: string })?.id,
      };
      log.info("Spectrum inbound iMessage", {
        id: record.id,
        from: record.from,
        bytes: record.text.length,
      });
      pushMessage(record);
    }
  } catch (err) {
    log.error("Spectrum stream ended", { error: String(err) });
  } finally {
    streamRunning = false;
  }
}

// Call once at agent startup (fire-and-forget). Re-entry is a no-op.
export function startSpectrum(): Promise<void> {
  if (startPromise) return startPromise;
  const projectId = config.SPECTRUM_PROJECT_ID;
  const projectSecret = config.SPECTRUM_PROJECT_SECRET;
  if (!projectId || !projectSecret) {
    log.warn(
      "SPECTRUM_PROJECT_ID / SPECTRUM_PROJECT_SECRET not set — iMessage ingest disabled",
    );
    startPromise = Promise.resolve();
    return startPromise;
  }

  startPromise = (async () => {
    try {
      const app = await Spectrum({
        projectId,
        projectSecret,
        providers: [imessage.config({ local: false })],
      });
      spectrumApp = app;
      log.info("Spectrum iMessage stream connected", { projectId });
      runStream(app).catch((err) => {
        log.error("Spectrum stream crashed", { error: String(err) });
      });
    } catch (err) {
      log.error("Spectrum connect failed", { error: String(err) });
      throw err;
    }
  })();

  return startPromise;
}

export async function stopSpectrum(): Promise<void> {
  if (spectrumApp) {
    try {
      await spectrumApp.stop();
    } catch (err) {
      log.warn("Spectrum stop failed", { error: String(err) });
    }
    spectrumApp = null;
  }
  startPromise = null;
  streamRunning = false;
}

// Drain buffered inbound messages for a handle. Messages are removed after
// return so the same message is not ingested twice across polls.
export async function listMessages(
  handle: string,
  options: { sinceId?: string; limit?: number } = {},
): Promise<IMessageRecord[]> {
  await startSpectrum().catch(() => {});
  const needle = handle.toLowerCase();
  const e164Alt = needle.startsWith("+1")
    ? needle.slice(2)
    : `+1${needle.replace(/^\+?1?/, "")}`;

  const matches: IMessageRecord[] = [];
  for (const m of buffer) {
    const from = m.from.toLowerCase();
    if (from === needle || from === e164Alt || from.endsWith(needle)) {
      matches.push(m);
    }
  }
  for (const m of matches) {
    const idx = buffer.indexOf(m);
    if (idx >= 0) buffer.splice(idx, 1);
  }

  const limited = options.limit ? matches.slice(-options.limit) : matches;
  log.info("listMessages (Spectrum drain)", {
    handle,
    returned: limited.length,
    bufferRemaining: buffer.length,
  });
  return limited;
}

export async function sendMessage(handle: string, text: string): Promise<void> {
  await startSpectrum();
  if (!spectrumApp) throw new Error("Spectrum not connected — set SPECTRUM_PROJECT_ID/SECRET");

  const spaceId = spaceByUser.get(handle.toLowerCase());
  if (!spaceId) {
    throw new Error(
      `No Spectrum space for ${handle} yet. Ask the user to text the agent first so the space id is learned.`,
    );
  }
  log.info("Sending iMessage via Spectrum", { handle, spaceId });
  await spectrumApp.send({ id: spaceId, type: "dm" } as never, text);
}

export async function imessageHealthCheck(): Promise<boolean> {
  if (!config.SPECTRUM_PROJECT_ID || !config.SPECTRUM_PROJECT_SECRET) return false;
  await startSpectrum().catch(() => {});
  return streamRunning;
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
    "Forwarded to Overturn via iMessage (Photon Spectrum):",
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
