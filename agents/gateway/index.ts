import { Hono } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";
import { createLogger } from "../../shared/logger";
import { sql, healthCheck as dbHealth } from "../../shared/db";
import { redis } from "../../shared/redis";
import {
  handleGmailAuthUrl,
  handleGmailCallback,
  handleGmailCheck,
  handleKnotCheck,
  handleManualIngest,
} from "../watcher/handler";
import { handleClassification } from "../classifier/handler";
import { handleResearch } from "../researcher/handler";
import { handleDraft } from "../drafter/handler";
import { handleSubmission } from "../submitter/handler";
import { handleForceEscalate } from "../escalator/handler";

const log = createLogger("gateway");
const app = new Hono();

app.use("*", cors());

// ── Health ──
app.get("/health", async (c) => {
  const db = await dbHealth();
  const redisOk = redis.status === "ready";

  return c.json({
    status: db && redisOk ? "healthy" : "degraded",
    services: { db, redis: redisOk },
    timestamp: new Date().toISOString(),
  });
});

// ── Cases ──
app.get("/api/cases", async (c) => {
  const userId = c.req.query("userId");
  if (!userId) return c.json({ error: "userId query param required" }, 400);

  const cases = await sql`
    SELECT * FROM cases
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
  `;

  return c.json({ cases });
});

app.get("/api/cases/:id", async (c) => {
  const { id } = c.req.param();

  const [caseRow] = await sql`SELECT * FROM cases WHERE id = ${id}`;
  if (!caseRow) return c.json({ error: "Case not found" }, 404);

  const events = await sql`
    SELECT * FROM events
    WHERE case_id = ${id}
    ORDER BY created_at ASC
  `;

  return c.json({ case: caseRow, events });
});

// ── Stats ──
app.get("/api/stats", async (c) => {
  const userId = c.req.query("userId");
  if (!userId) return c.json({ error: "userId query param required" }, 400);

  const [stats] = await sql`
    SELECT
      COUNT(*) as total_cases,
      COUNT(*) FILTER (WHERE status IN ('resolved_won', 'resolved_partial')) as won,
      COUNT(*) FILTER (WHERE status = 'resolved_lost') as lost,
      COUNT(*) FILTER (WHERE status NOT IN ('resolved_won', 'resolved_partial', 'resolved_lost', 'cancelled')) as active,
      COALESCE(SUM(recovered_amount) FILTER (WHERE recovered_amount IS NOT NULL), 0) as total_recovered
    FROM cases
    WHERE user_id = ${userId}
  `;

  return c.json({ stats });
});

// ── Drafted appeal (printable HTML — browser Print → PDF) ──
app.get("/api/cases/:id/appeal.html", async (c) => {
  const { id } = c.req.param();
  const [caseRow] = await sql`
    SELECT id, drafted_appeal_text, classification, created_at
    FROM cases WHERE id = ${id}
  `;
  if (!caseRow) return c.text("Case not found", 404);
  if (!caseRow.drafted_appeal_text) {
    return c.text("This case has no drafted appeal yet.", 404);
  }

  const text = caseRow.drafted_appeal_text as string;
  const classification = (caseRow.classification ?? {}) as {
    insurer?: string;
    denialReason?: string;
  };
  const insurer = classification.insurer ?? "Insurer";
  const denialReason = classification.denialReason ?? "";
  const created = new Date(caseRow.created_at as string).toLocaleDateString();

  const escape = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Appeal Letter — ${escape(insurer)}</title>
<style>
  @page { size: Letter; margin: 1in; }
  body { font-family: Georgia, "Times New Roman", serif; font-size: 11.5pt; line-height: 1.55; color: #111; max-width: 6.5in; margin: 0.5in auto; }
  header { border-bottom: 1px solid #ccc; padding-bottom: 12px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: baseline; }
  header .brand { font-weight: 700; letter-spacing: 0.02em; }
  header .meta { font-size: 10pt; color: #555; }
  .subject { background: #f7f7f7; border-left: 3px solid #555; padding: 10px 14px; margin-bottom: 22px; font-size: 10.5pt; }
  pre.body { white-space: pre-wrap; font-family: Georgia, "Times New Roman", serif; font-size: 11.5pt; line-height: 1.55; margin: 0; }
  .toolbar { position: fixed; top: 12px; right: 12px; display: flex; gap: 8px; }
  .toolbar button { font: inherit; font-size: 10pt; padding: 6px 12px; border: 1px solid #888; background: #fff; border-radius: 4px; cursor: pointer; }
  .toolbar button.primary { background: #111; color: #fff; border-color: #111; }
  @media print { .toolbar { display: none; } body { margin: 0; } }
</style>
</head>
<body>
<div class="toolbar">
  <button onclick="window.print()" class="primary">Print / Save as PDF</button>
</div>
<header>
  <div class="brand">OVERTURN · Formal Appeal</div>
  <div class="meta">Case ${escape(id.slice(0, 8))} · Drafted ${escape(created)}</div>
</header>
<div class="subject">
  <strong>Re:</strong> Appeal of adverse determination by ${escape(insurer)}${
    denialReason ? ` — "${escape(denialReason)}"` : ""
  }
</div>
<pre class="body">${escape(text)}</pre>
</body>
</html>`;

  return c.html(html);
});

// ── Events timeline ──
app.get("/api/cases/:id/events", async (c) => {
  const { id } = c.req.param();

  const events = await sql`
    SELECT * FROM events
    WHERE case_id = ${id}
    ORDER BY created_at ASC
  `;

  return c.json({ events });
});

// ── Ingest + pipeline triggers ──

const IngestSchema = z.object({
  userId: z.string().uuid(),
  rawText: z.string().min(10),
  source: z.enum(["gmail", "usps", "knot", "manual"]).optional(),
  sourceExternalId: z.string().min(1).optional(),
});

app.post("/api/ingest", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = IngestSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);

  const result = await handleManualIngest({
    userId: parsed.data.userId,
    rawText: parsed.data.rawText,
    source: parsed.data.source === "manual" ? "gmail" : parsed.data.source,
    sourceExternalId: parsed.data.sourceExternalId,
  });

  return c.json(result);
});

// PDF upload: multipart form with `file` (application/pdf) + `userId`. Extracts
// text server-side and hands the plain text to the same watcher ingest path.
app.post("/api/ingest/pdf", async (c) => {
  const form = await c.req.formData().catch(() => null);
  if (!form) return c.json({ error: "multipart form required" }, 400);
  const file = form.get("file");
  const userId = String(form.get("userId") ?? "");
  if (!userId) return c.json({ error: "userId field required" }, 400);
  if (!(file instanceof File)) return c.json({ error: "file field required" }, 400);

  const buf = Buffer.from(await file.arrayBuffer());
  let text = "";
  try {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: buf });
    const out = await parser.getText();
    text = (out.text || "")
      .replace(/^-- \d+ of \d+ --$/gm, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  } catch (err) {
    log.error("PDF parse failed", { error: String(err), name: file.name });
    return c.json({ error: `PDF parse failed: ${String(err)}` }, 400);
  }

  if (text.length < 20) {
    return c.json(
      { error: "PDF yielded <20 chars of text — likely scanned image, needs OCR" },
      400,
    );
  }

  const result = await handleManualIngest({
    userId,
    rawText: text,
    source: "gmail",
    sourceExternalId: `pdf:${file.name}:${buf.length}`,
  });
  return c.json({ ...result, chars: text.length, filename: file.name });
});

// ── Gmail OAuth ──
app.get("/api/auth/gmail/url", (c) => {
  const userId = c.req.query("userId");
  if (!userId) return c.json({ error: "userId query param required" }, 400);
  return c.json(handleGmailAuthUrl(userId));
});

app.get("/api/auth/gmail/callback", async (c) => {
  const code = c.req.query("code");
  const userId = c.req.query("state");
  if (!code || !userId) {
    return c.json({ error: "code and state query params required" }, 400);
  }
  try {
    const result = await handleGmailCallback({ userId, code });
    return c.json(result);
  } catch (err) {
    log.error("Gmail OAuth callback failed", { error: String(err) });
    return c.json({ error: String(err) }, 500);
  }
});

// ── Watchers ──
app.post("/api/watchers/gmail/poll", async (c) => {
  const userId = c.req.query("userId") ?? undefined;
  try {
    const results = await handleGmailCheck(userId);
    return c.json({ processed: results.length, results });
  } catch (err) {
    log.error("Gmail poll failed", { error: String(err) });
    return c.json({ error: String(err) }, 500);
  }
});

app.post("/api/watchers/knot/poll", async (c) => {
  const userId = c.req.query("userId") ?? undefined;
  try {
    const results = await handleKnotCheck(userId);
    return c.json({ processed: results.length, results });
  } catch (err) {
    log.error("Knot poll failed", { error: String(err) });
    return c.json({ error: String(err) }, 500);
  }
});

// Demo-only Knot preview: if Knot API key is missing or user has no
// knot_user_id, synthesize a deterministic set of flagged medical charges
// so the "Flagged card charges" panel always has something to render.
app.get("/api/demo/knot/preview", async (c) => {
  const userId = c.req.query("userId");
  if (!userId) return c.json({ error: "userId query param required" }, 400);

  const demoTransactions = [
    {
      id: "knot_demo_tx_001",
      merchant: "Central Valley Emergency Physicians",
      date: "2026-02-14",
      amount: 3994,
      mcc: "8011",
      flaggedReason: "OON physician at in-network ER (No Surprises Act)",
    },
    {
      id: "knot_demo_tx_002",
      merchant: "Pathology Associates LLC",
      date: "2026-03-02",
      amount: 612,
      mcc: "8071",
      flaggedReason: "Lab billed out-of-network at in-network hospital",
    },
    {
      id: "knot_demo_tx_003",
      merchant: "MedExpress Urgent Care",
      date: "2026-03-18",
      amount: 418,
      mcc: "8099",
      flaggedReason: "Charge exceeds plan allowed amount for urgent care",
    },
  ];

  // Filter out transactions already ingested as cases for this user.
  const existing = await sql<{ source_external_id: string }[]>`
    SELECT source_external_id FROM cases
    WHERE user_id = ${userId}
      AND source_external_id IS NOT NULL
  `;
  const seen = new Set(existing.map((r) => r.source_external_id));
  const fresh = demoTransactions.filter((t) => !seen.has(`knot:${t.id}`));

  return c.json({ transactions: fresh });
});

// One-shot: classify → research → draft. Submission stays user-gated.
app.post("/api/cases/:id/process", async (c) => {
  const { id } = c.req.param();

  try {
    const classified = await handleClassification(id);
    const researched = await handleResearch(id);
    const drafted = await handleDraft(id);
    return c.json({
      caseId: id,
      classification: classified.classification,
      precedentCount: researched.research.precedents.length,
      draftedAppealPreview: drafted.appealText.slice(0, 500),
    });
  } catch (err) {
    log.error("Pipeline processing failed", { caseId: id, error: String(err) });
    return c.json({ error: String(err) }, 500);
  }
});

const SubmitSchema = z.object({
  method: z.enum(["certified_mail", "fax", "portal"]).optional(),
});

app.post("/api/cases/:id/submit", async (c) => {
  const { id } = c.req.param();
  const body = await c.req.json().catch(() => ({}));
  const parsed = SubmitSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);

  try {
    const result = await handleSubmission(id, parsed.data.method);
    return c.json(result);
  } catch (err) {
    log.error("Submission failed", { caseId: id, error: String(err) });
    return c.json({ error: String(err) }, 500);
  }
});

app.post("/api/cases/:id/escalate", async (c) => {
  const { id } = c.req.param();

  try {
    const result = await handleForceEscalate(id);
    return c.json(result);
  } catch (err) {
    log.error("Escalation failed", { caseId: id, error: String(err) });
    return c.json({ error: String(err) }, 500);
  }
});

// Web UI is served by the Next.js app in web/ (see docker/Dockerfile.web).
// The gateway is API-only; non-/api routes fall through to Hono's 404.

const PORT = 3010;

log.info(`API gateway starting on port ${PORT}`);

export default {
  port: PORT,
  idleTimeout: 120,
  fetch: app.fetch,
};
