import { Hono } from "hono";
import { cors } from "hono/cors";
import { serveStatic } from "hono/bun";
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
});

app.post("/api/ingest", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = IngestSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);

  const result = await handleManualIngest({
    userId: parsed.data.userId,
    rawText: parsed.data.rawText,
    source: parsed.data.source === "manual" ? "gmail" : parsed.data.source,
  });

  return c.json(result);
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

// ── Static frontend (production build) ──
app.use("/*", serveStatic({ root: "./frontend/dist" }));
app.get("/*", serveStatic({ path: "./frontend/dist/index.html" }));

const PORT = 3010;

log.info(`API gateway starting on port ${PORT}`);

export default {
  port: PORT,
  fetch: app.fetch,
};
