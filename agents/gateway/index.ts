import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";
import { createLogger } from "../../shared/logger";
import { sql, healthCheck as dbHealth } from "../../shared/db";
import { redis } from "../../shared/redis";
import {
  handleGmailAuthUrl,
  handleGmailCallback,
  handleGmailCheck,
  handleImessageCheck,
  handleImessageIngest,
  handleKnotCheck,
  handleManualIngest,
} from "../watcher/handler";
import { ocrBuffer } from "../../shared/ocr";
import { handleClassification } from "../classifier/handler";
import { handleResearch } from "../researcher/handler";
import { handleDraft } from "../drafter/handler";
import { handleSubmission } from "../submitter/handler";
import { handleForceEscalate } from "../escalator/handler";
import {
  RegisterSchema,
  LoginSchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
  hashPassword,
  verifyPassword,
  issueSession,
  clearSession,
  loadSessionUser,
  requireUser,
  getUser,
  createPasswordResetToken,
  consumePasswordResetToken,
} from "../../shared/auth";
import { rateLimit } from "../../shared/rate-limit";
import { notifyPasswordReset } from "../../shared/email";
import { config } from "../../shared/config";
import {
  createSession as createKnotSession,
  isLikelySurpriseBill,
  syncTransactions as syncKnotTransactions,
} from "../../shared/knot";

const log = createLogger("gateway");
const app = new Hono();

app.use("*", cors({ origin: (o) => o, credentials: true }));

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

// ── Auth rate limits ──
// Argon2id is ~100ms, so without a bucket a single IP can pin the event loop.
// Login/register share a bucket (20 attempts / 15 min). Password reset request
// + consume each get their own, tighter bucket so stuffed tokens don't DoS.
const loginLimiter = rateLimit({ windowSec: 900, max: 20, keyPrefix: "auth" });
const resetReqLimiter = rateLimit({ windowSec: 3600, max: 5, keyPrefix: "reset-req" });
const resetDoLimiter = rateLimit({ windowSec: 900, max: 10, keyPrefix: "reset-do" });

app.use("/api/auth/register", loginLimiter);
app.use("/api/auth/login", loginLimiter);
app.use("/api/auth/forgot-password", resetReqLimiter);
app.use("/api/auth/reset-password", resetDoLimiter);

// ── Auth ──
app.post("/api/auth/register", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);

  const emailLower = parsed.data.email.toLowerCase();
  const [existing] = await sql`
    SELECT id FROM users WHERE lower(email) = ${emailLower} LIMIT 1
  `;
  if (existing) return c.json({ error: "email already registered" }, 409);

  const hash = await hashPassword(parsed.data.password);
  const [row] = await sql`
    INSERT INTO users (email, password_hash, display_name, last_login_at)
    VALUES (${emailLower}, ${hash}, ${parsed.data.displayName ?? null}, now())
    RETURNING id, email, display_name, onboarding_complete
  `;
  if (!row) return c.json({ error: "insert failed" }, 500);
  issueSession(c, row.id as string);
  return c.json(
    {
      user: {
        id: row.id,
        email: row.email,
        displayName: row.display_name,
        onboardingComplete: Boolean(row.onboarding_complete),
      },
    },
    201,
  );
});

app.post("/api/auth/login", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);

  const emailLower = parsed.data.email.toLowerCase();
  const [row] = await sql`
    SELECT id, email, display_name, onboarding_complete, password_hash
    FROM users WHERE lower(email) = ${emailLower} LIMIT 1
  `;
  if (!row || !row.password_hash) {
    return c.json({ error: "invalid credentials" }, 401);
  }
  const ok = await verifyPassword(parsed.data.password, row.password_hash as string);
  if (!ok) return c.json({ error: "invalid credentials" }, 401);

  await sql`UPDATE users SET last_login_at = now() WHERE id = ${row.id}`;
  issueSession(c, row.id as string);
  return c.json({
    user: {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      onboardingComplete: Boolean(row.onboarding_complete),
    },
  });
});

app.post("/api/auth/logout", (c) => {
  clearSession(c);
  return c.json({ ok: true });
});

// Always 200 so we don't leak which emails are registered.
app.post("/api/auth/forgot-password", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = ForgotPasswordSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);

  const emailLower = parsed.data.email.toLowerCase();
  const [row] = await sql`
    SELECT id FROM users WHERE lower(email) = ${emailLower} LIMIT 1
  `;
  if (row) {
    try {
      const { token } = await createPasswordResetToken(row.id as string);
      const base = config.APP_BASE_URL || "http://localhost:3000";
      const url = `${base}/reset-password?token=${encodeURIComponent(token)}`;
      await notifyPasswordReset(row.id as string, url);
    } catch (err) {
      log.warn("forgot-password send failed", { error: String(err) });
    }
  }
  return c.json({ ok: true });
});

app.post("/api/auth/reset-password", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = ResetPasswordSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);

  const consumed = await consumePasswordResetToken(parsed.data.token);
  if (!consumed) return c.json({ error: "invalid or expired token" }, 400);

  const hash = await hashPassword(parsed.data.password);
  await sql`
    UPDATE users SET password_hash = ${hash}, updated_at = NOW()
    WHERE id = ${consumed.userId}
  `;
  return c.json({ ok: true });
});

app.get("/api/auth/me", async (c) => {
  const user = await loadSessionUser(c);
  if (!user) return c.json({ user: null });
  return c.json({ user });
});

// ── Auth middleware: protect everything below ──
app.use("/api/cases/*", requireUser);
app.use("/api/cases", requireUser);
app.use("/api/stats", requireUser);
app.use("/api/ingest", requireUser);
app.use("/api/ingest/pdf", requireUser);
app.use("/api/ingest/imessage", requireUser);
app.use("/api/ingest/usps", requireUser);
app.use("/api/watchers/*", requireUser);
app.use("/api/demo/*", requireUser);
app.use("/api/settings", requireUser);
app.use("/api/settings/*", requireUser);
app.use("/api/onboarding", requireUser);
app.use("/api/onboarding/*", requireUser);

// ── Cases ──
app.get("/api/cases", async (c) => {
  const userId = getUser(c).id;
  const cases = await sql`
    SELECT * FROM cases
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
  `;

  return c.json({ cases });
});

app.get("/api/cases/:id", async (c) => {
  const { id } = c.req.param();
  const userId = getUser(c).id;

  const [caseRow] = await sql`
    SELECT * FROM cases WHERE id = ${id} AND user_id = ${userId}
  `;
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
  const userId = getUser(c).id;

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
  const userId = getUser(c).id;
  const [caseRow] = await sql`
    SELECT id, drafted_appeal_text, classification, created_at
    FROM cases WHERE id = ${id} AND user_id = ${userId}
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
  const userId = getUser(c).id;

  const [owned] = await sql`SELECT 1 FROM cases WHERE id = ${id} AND user_id = ${userId}`;
  if (!owned) return c.json({ error: "Case not found" }, 404);

  const events = await sql`
    SELECT * FROM events
    WHERE case_id = ${id}
    ORDER BY created_at ASC
  `;

  return c.json({ events });
});

// ── Ingest + pipeline triggers ──

const IngestSchema = z.object({
  rawText: z.string().min(10),
  source: z.enum(["gmail", "usps", "knot", "manual"]).optional(),
  sourceExternalId: z.string().min(1).optional(),
});

app.post("/api/ingest", async (c) => {
  const userId = getUser(c).id;
  const body = await c.req.json().catch(() => null);
  const parsed = IngestSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);

  const result = await handleManualIngest({
    userId,
    rawText: parsed.data.rawText,
    source: parsed.data.source === "manual" ? "gmail" : parsed.data.source,
    sourceExternalId: parsed.data.sourceExternalId,
  });

  return c.json(result);
});

// PDF upload: multipart form with `file` (application/pdf) + `userId`. Extracts
// text server-side and hands the plain text to the same watcher ingest path.
app.post("/api/ingest/pdf", async (c) => {
  const userId = getUser(c).id;
  const form = await c.req.formData().catch(() => null);
  if (!form) return c.json({ error: "multipart form required" }, 400);
  const file = form.get("file");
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

// USPS Informed Delivery: upload mailpiece scan (jpg/png) → vision OCR → ingest.
app.post("/api/ingest/usps", async (c) => {
  const userId = getUser(c).id;
  const form = await c.req.formData().catch(() => null);
  if (!form) return c.json({ error: "multipart form required" }, 400);
  const file = form.get("file");
  if (!(file instanceof File)) return c.json({ error: "file field required" }, 400);

  const buf = Buffer.from(await file.arrayBuffer());
  let text = "";
  try {
    text = await ocrBuffer(buf, file.name, {
      prompt:
        "This is a scanned letter or USPS Informed Delivery mailpiece image. Extract ALL text verbatim, preserving line breaks. Return plain text only, no commentary.",
    });
    text = text.trim();
  } catch (err) {
    log.error("USPS OCR failed", { error: String(err), name: file.name });
    return c.json({ error: `OCR failed: ${String(err)}` }, 500);
  }

  if (text.length < 20) {
    return c.json({ error: "OCR yielded <20 chars — image unclear?" }, 400);
  }

  const result = await handleManualIngest({
    userId,
    rawText: text,
    source: "usps",
    sourceExternalId: `usps:${file.name}:${buf.length}`,
  });
  return c.json({ ...result, chars: text.length, filename: file.name });
});

// ── Draft edit ──
const DraftSchema = z.object({ text: z.string().min(40).max(30000) });

app.put("/api/cases/:id/draft", async (c) => {
  const { id } = c.req.param();
  const userId = getUser(c).id;
  const [owned] = await sql`SELECT 1 FROM cases WHERE id = ${id} AND user_id = ${userId}`;
  if (!owned) return c.json({ error: "Case not found" }, 404);

  const body = await c.req.json().catch(() => null);
  const parsed = DraftSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);

  await sql`
    UPDATE cases
    SET drafted_appeal_text = ${parsed.data.text}, updated_at = now()
    WHERE id = ${id}
  `;
  await sql`
    INSERT INTO events (case_id, agent_name, event_type, payload)
    VALUES (${id}, 'user', 'draft_edited', ${JSON.stringify({
      chars: parsed.data.text.length,
    })})
  `;
  return c.json({ ok: true });
});

app.post("/api/cases/:id/redraft", async (c) => {
  const { id } = c.req.param();
  const userId = getUser(c).id;
  const [owned] = await sql`SELECT 1 FROM cases WHERE id = ${id} AND user_id = ${userId}`;
  if (!owned) return c.json({ error: "Case not found" }, 404);

  await sql`UPDATE cases SET drafted_appeal_text = NULL, drafted_appeal_url = NULL WHERE id = ${id}`;
  try {
    const drafted = await handleDraft(id);
    return c.json({ ok: true, length: drafted.appealText.length });
  } catch (err) {
    log.error("Redraft failed", { caseId: id, error: String(err) });
    return c.json({ error: String(err) }, 500);
  }
});

// ── Onboarding ──
const OnboardingSchema = z.object({
  policyText: z.string().optional(),
  policyFileName: z.string().optional(),
  connectedGmail: z.boolean().optional(),
});

app.post("/api/onboarding/complete", async (c) => {
  const userId = getUser(c).id;
  const body = await c.req.json().catch(() => null);
  const parsed = OnboardingSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);

  await sql`
    UPDATE users SET
      onboarding_complete = TRUE,
      policy_doc_text = COALESCE(${parsed.data.policyText ?? null}, policy_doc_text),
      policy_doc_filename = COALESCE(${parsed.data.policyFileName ?? null}, policy_doc_filename)
    WHERE id = ${userId}
  `;
  return c.json({ ok: true });
});

// ── Settings ──
app.get("/api/settings", async (c) => {
  const userId = getUser(c).id;
  const [row] = await sql`
    SELECT email, display_name, onboarding_complete, notification_prefs,
           policy_doc_text, gmail_credentials, knot_user_id, imessage_handle,
           last_login_at, full_name, address_line1, address_line2,
           address_city, address_state, address_zip
    FROM users WHERE id = ${userId}
  `;
  if (!row) return c.json({ error: "user not found" }, 404);

  const policyText = (row.policy_doc_text as string | null) ?? null;
  return c.json({
    settings: {
      email: row.email,
      displayName: row.display_name,
      onboardingComplete: Boolean(row.onboarding_complete),
      notificationPrefs: row.notification_prefs ?? {
        email: true,
        approvals: true,
        escalations: true,
      },
      policyDocExcerpt: policyText ? policyText.slice(0, 500) : null,
      hasGmail: Boolean(row.gmail_credentials),
      hasKnot: Boolean(row.knot_user_id),
      imessageHandle: (row.imessage_handle as string | null) ?? null,
      lastLoginAt: row.last_login_at,
      mailingAddress: {
        fullName: (row.full_name as string | null) ?? null,
        line1: (row.address_line1 as string | null) ?? null,
        line2: (row.address_line2 as string | null) ?? null,
        city: (row.address_city as string | null) ?? null,
        state: (row.address_state as string | null) ?? null,
        zip: (row.address_zip as string | null) ?? null,
      },
    },
  });
});

const MailingAddressSchema = z.object({
  fullName: z.string().trim().max(200).nullable().optional(),
  line1: z.string().trim().max(200).nullable().optional(),
  line2: z.string().trim().max(200).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  state: z.string().trim().max(50).nullable().optional(),
  zip: z.string().trim().max(20).nullable().optional(),
});

const SettingsUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(120).optional(),
  notificationPrefs: z
    .object({
      email: z.boolean(),
      approvals: z.boolean(),
      escalations: z.boolean(),
    })
    .optional(),
  policyText: z.string().max(100_000).optional(),
  // E.164 phone ("+15551234567") or email. Empty string clears it.
  imessageHandle: z
    .string()
    .trim()
    .max(254)
    .regex(/^$|^(\+?[0-9()\-\s]{7,20}|[^\s@]+@[^\s@]+\.[^\s@]+)$/, "Must be a phone number or email")
    .optional(),
  mailingAddress: MailingAddressSchema.optional(),
});

app.put("/api/settings", async (c) => {
  const userId = getUser(c).id;
  const body = await c.req.json().catch(() => null);
  const parsed = SettingsUpdateSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);

  const d = parsed.data;
  if (d.displayName !== undefined) {
    await sql`UPDATE users SET display_name = ${d.displayName} WHERE id = ${userId}`;
  }
  if (d.notificationPrefs) {
    await sql`
      UPDATE users SET notification_prefs = ${sql.json(d.notificationPrefs)}
      WHERE id = ${userId}
    `;
  }
  if (d.policyText !== undefined) {
    await sql`UPDATE users SET policy_doc_text = ${d.policyText} WHERE id = ${userId}`;
  }
  if (d.imessageHandle !== undefined) {
    const value = d.imessageHandle.trim() === "" ? null : d.imessageHandle.trim();
    await sql`UPDATE users SET imessage_handle = ${value} WHERE id = ${userId}`;
  }
  if (d.mailingAddress) {
    const m = d.mailingAddress;
    const norm = (v: string | null | undefined) =>
      v === undefined ? undefined : v === null || v.trim() === "" ? null : v.trim();
    const fullName = norm(m.fullName);
    const line1 = norm(m.line1);
    const line2 = norm(m.line2);
    const city = norm(m.city);
    const state = norm(m.state);
    const zip = norm(m.zip);
    if (fullName !== undefined) {
      await sql`UPDATE users SET full_name = ${fullName} WHERE id = ${userId}`;
    }
    if (line1 !== undefined) {
      await sql`UPDATE users SET address_line1 = ${line1} WHERE id = ${userId}`;
    }
    if (line2 !== undefined) {
      await sql`UPDATE users SET address_line2 = ${line2} WHERE id = ${userId}`;
    }
    if (city !== undefined) {
      await sql`UPDATE users SET address_city = ${city} WHERE id = ${userId}`;
    }
    if (state !== undefined) {
      await sql`UPDATE users SET address_state = ${state} WHERE id = ${userId}`;
    }
    if (zip !== undefined) {
      await sql`UPDATE users SET address_zip = ${zip} WHERE id = ${userId}`;
    }
  }

  const [row] = await sql`
    SELECT email, display_name, onboarding_complete, notification_prefs,
           policy_doc_text, gmail_credentials, knot_user_id, imessage_handle,
           last_login_at, full_name, address_line1, address_line2,
           address_city, address_state, address_zip
    FROM users WHERE id = ${userId}
  `;
  if (!row) return c.json({ error: "user not found" }, 404);
  const policyText = (row.policy_doc_text as string | null) ?? null;
  return c.json({
    settings: {
      email: row.email,
      displayName: row.display_name,
      onboardingComplete: Boolean(row.onboarding_complete),
      notificationPrefs: row.notification_prefs ?? {
        email: true,
        approvals: true,
        escalations: true,
      },
      policyDocExcerpt: policyText ? policyText.slice(0, 500) : null,
      hasGmail: Boolean(row.gmail_credentials),
      hasKnot: Boolean(row.knot_user_id),
      imessageHandle: (row.imessage_handle as string | null) ?? null,
      lastLoginAt: row.last_login_at,
      mailingAddress: {
        fullName: (row.full_name as string | null) ?? null,
        line1: (row.address_line1 as string | null) ?? null,
        line2: (row.address_line2 as string | null) ?? null,
        city: (row.address_city as string | null) ?? null,
        state: (row.address_state as string | null) ?? null,
        zip: (row.address_zip as string | null) ?? null,
      },
    },
  });
});

// ── Gmail OAuth ──
app.get("/api/auth/gmail/url", async (c) => {
  const user = await loadSessionUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  return c.json(handleGmailAuthUrl(user.id));
});

async function gmailCallbackHandler(c: Context) {
  const code = c.req.query("code");
  const userId = c.req.query("state");
  if (!code || !userId) {
    return c.json({ error: "code and state query params required" }, 400);
  }
  try {
    await handleGmailCallback({ userId, code });
    return c.redirect(`${config.APP_BASE_URL}/settings?gmail=connected`);
  } catch (err) {
    log.error("Gmail OAuth callback failed", { error: String(err) });
    return c.redirect(`${config.APP_BASE_URL}/settings?gmail=error&msg=${encodeURIComponent(String(err))}`);
  }
}

app.get("/api/auth/gmail/callback", gmailCallbackHandler);
// Alias for the redirect URI registered in Google Cloud Console.
app.get("/auth/gmail/callback", gmailCallbackHandler);

// ── Watchers ──
app.post("/api/watchers/gmail/poll", async (c) => {
  const userId = getUser(c).id;
  try {
    const results = await handleGmailCheck(userId);
    return c.json({ processed: results.length, results });
  } catch (err) {
    log.error("Gmail poll failed", { error: String(err) });
    return c.json({ error: String(err) }, 500);
  }
});

app.post("/api/watchers/knot/poll", async (c) => {
  const userId = getUser(c).id;
  try {
    const results = await handleKnotCheck(userId);
    return c.json({ processed: results.length, results });
  } catch (err) {
    log.error("Knot poll failed", { error: String(err) });
    return c.json({ error: String(err) }, 500);
  }
});

// Create a real Knot Link session for the signed-in user. The returned
// session token is handed to the Knot Link SDK on the frontend, which
// opens Knot's hosted auth flow. After the user completes linking, the
// SDK calls /api/watchers/knot/link with the merchant_id.
app.post("/api/watchers/knot/session", async (c) => {
  const user = getUser(c);
  try {
    const knotUserId = `overturn_${user.id}`;
    const { session } = await createKnotSession(knotUserId);
    await sql`
      UPDATE users SET knot_user_id = ${knotUserId}
      WHERE id = ${user.id} AND (knot_user_id IS NULL OR knot_user_id <> ${knotUserId})
    `;
    return c.json({
      session,
      externalUserId: knotUserId,
      clientId: config.KNOT_CLIENT_ID ?? null,
      environment: config.KNOT_ENV,
    });
  } catch (err) {
    log.error("Knot session create failed", { error: String(err) });
    return c.json({ error: String(err) }, 500);
  }
});

const KnotLinkSchema = z.object({
  merchantId: z.number().int().positive(),
  merchantName: z.string().max(200).optional(),
});

app.post("/api/watchers/knot/link", async (c) => {
  const user = getUser(c);
  const body = await c.req.json().catch(() => null);
  const parsed = KnotLinkSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);

  await sql`
    INSERT INTO knot_linked_merchants (user_id, merchant_id, merchant_name)
    VALUES (${user.id}, ${parsed.data.merchantId}, ${parsed.data.merchantName ?? null})
    ON CONFLICT (user_id, merchant_id)
    DO UPDATE SET merchant_name = EXCLUDED.merchant_name
  `;
  return c.json({ ok: true });
});

// Demo helper: injects a synthesized surprise-bill charge into the user's
// case queue without needing a real Knot merchant link. Runs the full
// classify→research→draft pipeline so the demo flows end-to-end.
const SimulateSchema = z.object({
  merchant: z.string().min(1).max(120).optional(),
  amount: z.number().positive().max(1_000_000).optional(),
  mcc: z.string().max(8).optional(),
  reason: z.string().max(200).optional(),
});

app.post("/api/demo/knot/simulate", async (c) => {
  const user = getUser(c);
  const body = await c.req.json().catch(() => ({}));
  const parsed = SimulateSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);

  const merchant = parsed.data.merchant ?? "Central Valley Emergency Physicians";
  const amount = parsed.data.amount ?? 3994;
  const mcc = parsed.data.mcc ?? "8011";
  const reason =
    parsed.data.reason ??
    "OON physician at in-network ER (No Surprises Act violation)";
  const txId = `sim_${crypto.randomUUID().slice(0, 12)}`;
  const isoDate = new Date().toISOString().slice(0, 10);

  const rawText = [
    "Flagged healthcare charge from Knot TransactionLink (simulated).",
    "",
    `Merchant: ${merchant}`,
    `Date: ${isoDate}`,
    `Amount: USD ${amount.toFixed(2)}`,
    `Merchant category code: ${mcc}`,
    `Flag reason: ${reason}`,
    "",
    "This charge appears on your card but does not match any in-network EOB on record.",
    "Likely No Surprises Act violation — merits review and potential balance-billing appeal.",
  ].join("\n");

  const { caseId, status } = await handleManualIngest({
    userId: user.id,
    rawText,
    source: "knot",
    sourceExternalId: `knot:${txId}`,
  });

  try {
    await handleClassification(caseId);
    await handleResearch(caseId);
    await handleDraft(caseId);
  } catch (err) {
    log.warn("Simulated-charge pipeline partial", { caseId, error: String(err) });
  }

  return c.json({ caseId, status, merchant, amount, mcc });
});

app.get("/api/watchers/knot/merchants", async (c) => {
  const userId = getUser(c).id;
  const rows = await sql<{ merchant_id: number; merchant_name: string | null; linked_at: Date; last_synced_at: Date | null }[]>`
    SELECT merchant_id, merchant_name, linked_at, last_synced_at
    FROM knot_linked_merchants WHERE user_id = ${userId}
    ORDER BY linked_at DESC
  `;
  return c.json({
    merchants: rows.map((r) => ({
      merchantId: Number(r.merchant_id),
      merchantName: r.merchant_name,
      linkedAt: r.linked_at,
      lastSyncedAt: r.last_synced_at,
    })),
  });
});

app.post("/api/watchers/imessage/poll", async (c) => {
  const userId = getUser(c).id;
  try {
    const results = await handleImessageCheck(userId);
    return c.json({ processed: results.length, results });
  } catch (err) {
    log.error("iMessage poll failed", { error: String(err) });
    return c.json({ error: String(err) }, 500);
  }
});

// Session-authed webhook: openclaw channel router (or a demo caller) POSTs
// a single iMessage record directly, we dedup + ingest it without touching
// the openclaw daemon. Useful when your daemon lives off-box or you want to
// proxy messages through a bridge.
const ImessageIngestSchema = z.object({
  messageId: z.string().min(1).max(256),
  date: z.string().min(1).max(64).optional(),
  from: z.string().min(1).max(254),
  text: z.string().min(1).max(100_000),
  attachments: z
    .array(
      z.object({
        name: z.string().max(512),
        mimeType: z.string().max(128).optional(),
        url: z.string().max(2048).optional(),
      }),
    )
    .max(20)
    .optional(),
  force: z.boolean().optional(),
});

app.post("/api/ingest/imessage", async (c) => {
  const userId = getUser(c).id;
  const body = await c.req.json().catch(() => null);
  const parsed = ImessageIngestSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);

  const d = parsed.data;
  const result = await handleImessageIngest(
    userId,
    {
      id: d.messageId,
      date: d.date ?? new Date().toISOString(),
      from: d.from,
      text: d.text,
      attachments: d.attachments,
    },
    { force: d.force ?? false },
  );

  if (!result.ingested) {
    return c.json({
      caseId: null,
      created: false,
      ingested: false,
      reason: "message did not match insurer/denial keywords (pass force=true to override)",
    });
  }
  return c.json({ caseId: result.caseId, created: result.created, ingested: true });
});

// Demo-only iMessage preview: returns a deterministic set of denial-ish
// inbound messages so the UI's "Forwarded to Overturn" feed always has
// content to show, even without a live openclaw imessage channel.
app.get("/api/demo/imessage/preview", async (c) => {
  const userId = getUser(c).id;

  const demoMessages = [
    {
      id: "imessage_demo_msg_001",
      from: "+18005551099",
      date: "2026-04-16T14:02:11Z",
      text:
        "Fwd: Your prior authorization request for Humira (adalimumab) 40mg has been DENIED by UnitedHealthcare. Reason: step therapy required per policy UM.2024.018.",
    },
    {
      id: "imessage_demo_msg_002",
      from: "member.svc@anthem.com",
      date: "2026-04-17T09:41:00Z",
      text:
        "Explanation of Benefits: claim 2026-ANTH-44912 for outpatient MRI billed $4,200 was denied as not medically necessary. You have 180 days to appeal.",
    },
    {
      id: "imessage_demo_msg_003",
      from: "+12125550188",
      date: "2026-04-17T20:08:55Z",
      text:
        "Hey — just forwarded you my ER bill. Got charged $3,994 by an out-of-network physician at an in-network ER, can you appeal it?",
    },
  ];

  const existing = await sql<{ source_external_id: string }[]>`
    SELECT source_external_id FROM cases
    WHERE user_id = ${userId}
      AND source_external_id IS NOT NULL
  `;
  const seen = new Set(existing.map((r) => r.source_external_id));
  const fresh = demoMessages.filter((m) => !seen.has(`imessage:${m.id}`));

  return c.json({ messages: fresh });
});

// Real Knot preview: pulls live transactions for every linked merchant
// via Knot /transactions/sync, filters to likely-surprise medical bills,
// and drops any already ingested as cases. No fixtures — if the user
// hasn't linked a merchant, the list is empty.
app.get("/api/demo/knot/preview", async (c) => {
  const user = getUser(c);
  const [row] = await sql<{ knot_user_id: string | null }[]>`
    SELECT knot_user_id FROM users WHERE id = ${user.id}
  `;
  const knotUserId = row?.knot_user_id ?? null;
  if (!knotUserId) return c.json({ transactions: [] });

  const merchants = await sql<{ merchant_id: number }[]>`
    SELECT merchant_id FROM knot_linked_merchants WHERE user_id = ${user.id}
  `;
  if (merchants.length === 0) return c.json({ transactions: [] });

  const existing = await sql<{ source_external_id: string }[]>`
    SELECT source_external_id FROM cases
    WHERE user_id = ${user.id} AND source_external_id IS NOT NULL
  `;
  const seen = new Set(existing.map((r) => r.source_external_id));

  const flagged: Array<{
    id: string;
    merchant: string;
    date: string;
    amount: number;
    mcc: string;
    flaggedReason: string;
  }> = [];

  for (const m of merchants) {
    try {
      const { transactions } = await syncKnotTransactions(knotUserId, Number(m.merchant_id));
      for (const tx of transactions) {
        if (!isLikelySurpriseBill(tx)) continue;
        if (seen.has(`knot:${tx.id}`)) continue;
        flagged.push({
          id: tx.id,
          merchant: tx.merchantName,
          date: tx.date.slice(0, 10),
          amount: Math.round(tx.amount * 100),
          mcc: tx.merchantCategoryCode ?? "",
          flaggedReason: tx.description
            ? `Flagged: ${tx.description}`
            : "Medical charge ≥ $250 without matching EOB on record",
        });
      }
    } catch (err) {
      log.warn("Knot preview sync failed", { merchantId: m.merchant_id, error: String(err) });
    }
  }

  return c.json({ transactions: flagged });
});

// One-shot: classify → research → draft. Submission stays user-gated.
app.post("/api/cases/:id/process", async (c) => {
  const { id } = c.req.param();
  const userId = getUser(c).id;

  const [owned] = await sql`SELECT 1 FROM cases WHERE id = ${id} AND user_id = ${userId}`;
  if (!owned) return c.json({ error: "Case not found" }, 404);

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
  const userId = getUser(c).id;
  const [owned] = await sql`SELECT 1 FROM cases WHERE id = ${id} AND user_id = ${userId}`;
  if (!owned) return c.json({ error: "Case not found" }, 404);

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

// Admin simulates the insurer's decision on a submitted appeal. "Overturn"
// means the insurer sided with the member — case is resolved in their favor
// and the claim amount is recorded as recovered. "Uphold" means the denial
// stood, and the case moves to the next escalation tier automatically.
const OverturnSchema = z.object({
  recoveredAmount: z.number().nonnegative().optional(),
  note: z.string().trim().max(500).optional(),
});

app.post("/api/cases/:id/overturn", async (c) => {
  const { id } = c.req.param();
  const userId = getUser(c).id;
  const [row] = await sql`
    SELECT status, classification FROM cases WHERE id = ${id} AND user_id = ${userId}
  `;
  if (!row) return c.json({ error: "Case not found" }, 404);
  if (row.status !== "submitted" && row.status !== "awaiting_response") {
    return c.json({ error: `Cannot overturn a case in status ${row.status}` }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const parsed = OverturnSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);

  const classification = row.classification as { claimAmount?: number } | null;
  const recovered =
    parsed.data.recoveredAmount ?? classification?.claimAmount ?? 0;

  await sql`
    UPDATE cases SET
      status = 'resolved_won',
      resolved_at = NOW(),
      recovered_amount = ${recovered},
      updated_at = NOW()
    WHERE id = ${id}
  `;
  await sql`INSERT INTO events (case_id, agent_name, event_type, payload)
    VALUES (${id}, 'insurer', 'appeal_overturned', ${sql.json({
      recoveredAmount: recovered,
      note: parsed.data.note ?? null,
    })})`;

  try {
    const [caseRow] = await sql`SELECT user_id FROM cases WHERE id = ${id}`;
    if (caseRow) {
      const { notifyResolvedWon } = await import("../../shared/email");
      await notifyResolvedWon(caseRow.user_id as string, id, recovered);
    }
  } catch (err) {
    log.warn("notifyResolvedWon failed", { caseId: id, error: String(err) });
  }

  return c.json({ overturned: true, recoveredAmount: recovered });
});

const UpholdSchema = z.object({
  reason: z.string().trim().min(1).max(500).optional(),
});

// Insurer upheld the denial. The case flips to resolved_lost and the member
// decides what to do next from their dashboard: fight again (re-run the
// pipeline at a stronger tier) or drop the case. No automatic escalation —
// the member is always in the loop after a loss.
app.post("/api/cases/:id/uphold", async (c) => {
  const { id } = c.req.param();
  const userId = getUser(c).id;
  const [row] = await sql`SELECT status FROM cases WHERE id = ${id} AND user_id = ${userId}`;
  if (!row) return c.json({ error: "Case not found" }, 404);
  if (row.status !== "submitted" && row.status !== "awaiting_response") {
    return c.json({ error: `Cannot uphold a case in status ${row.status}` }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const parsed = UpholdSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const reason = parsed.data.reason ?? null;

  await sql`INSERT INTO events (case_id, agent_name, event_type, payload)
    VALUES (${id}, 'insurer', 'appeal_upheld', ${sql.json({ reason })})`;

  await sql`
    UPDATE cases SET status = 'resolved_lost', resolved_at = NOW(), updated_at = NOW()
    WHERE id = ${id}
  `;
  return c.json({ upheld: true });
});

// Member chose to fight again after a loss. Wipe the draft + submission
// state, escalate the tier so the next appeal uses the external-review /
// regulator prompt, and re-run classify → research → draft → submit.
app.post("/api/cases/:id/fight-again", async (c) => {
  const { id } = c.req.param();
  const userId = getUser(c).id;
  const [row] = await sql`
    SELECT status, escalation_tier FROM cases WHERE id = ${id} AND user_id = ${userId}
  `;
  if (!row) return c.json({ error: "Case not found" }, 404);
  if (row.status !== "resolved_lost") {
    return c.json({ error: `Cannot fight again from status ${row.status}` }, 400);
  }

  const nextTier =
    row.escalation_tier === "none"
      ? "internal_appeal_level_2"
      : row.escalation_tier === "internal_appeal_level_2"
        ? "external_review"
        : row.escalation_tier === "external_review"
          ? "state_insurance_commissioner"
          : "state_attorney_general";

  await sql`
    UPDATE cases SET
      status = 'researching',
      escalation_tier = ${nextTier},
      resolved_at = NULL,
      drafted_appeal_text = NULL,
      drafted_appeal_url = NULL,
      submission_method = NULL,
      submitted_at = NULL,
      tracking_number = NULL,
      updated_at = NOW()
    WHERE id = ${id}
  `;
  await sql`INSERT INTO events (case_id, agent_name, event_type, payload)
    VALUES (${id}, 'member', 'fight_again_requested', ${sql.json({ newTier: nextTier })})`;

  try {
    await handleResearch(id);
    const drafted = await handleDraft(id);
    return c.json({ ok: true, newTier: nextTier, draftedPreview: drafted.appealText.slice(0, 500) });
  } catch (err) {
    log.error("Fight-again pipeline failed", { caseId: id, error: String(err) });
    return c.json({ error: String(err) }, 500);
  }
});

app.post("/api/cases/:id/drop", async (c) => {
  const { id } = c.req.param();
  const userId = getUser(c).id;
  const [row] = await sql`SELECT status FROM cases WHERE id = ${id} AND user_id = ${userId}`;
  if (!row) return c.json({ error: "Case not found" }, 404);

  await sql`
    UPDATE cases SET status = 'cancelled', resolved_at = NOW(), updated_at = NOW()
    WHERE id = ${id}
  `;
  await sql`INSERT INTO events (case_id, agent_name, event_type, payload)
    VALUES (${id}, 'member', 'case_dropped', ${sql.json({ prior_status: row.status })})`;
  return c.json({ ok: true });
});

app.post("/api/cases/:id/escalate", async (c) => {
  const { id } = c.req.param();
  const userId = getUser(c).id;
  const [owned] = await sql`SELECT 1 FROM cases WHERE id = ${id} AND user_id = ${userId}`;
  if (!owned) return c.json({ error: "Case not found" }, 404);

  const body = await c.req.json().catch(() => ({}));
  const reason = typeof body?.reason === "string" ? body.reason : undefined;

  try {
    const result = await handleForceEscalate(id, reason);
    return c.json(result);
  } catch (err) {
    log.error("Escalation failed", { caseId: id, error: String(err) });
    return c.json({ error: String(err) }, 500);
  }
});

// ── Dedalus machine status ──
app.get("/api/dedalus/machines", async (c) => {
  try {
    const { listMachines } = await import("../../shared/dedalus");
    const machines = await listMachines();
    return c.json({ machines });
  } catch (err) {
    log.warn("Dedalus machines list failed", { error: String(err) });
    return c.json({ machines: [] });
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
