import { config } from "./config";
import { sql } from "./db";
import { createLogger } from "./logger";

const log = createLogger("email");

interface SendArgs {
  to: string;
  subject: string;
  html: string;
  text: string;
  cc?: string;
  replyTo?: string;
  attachments?: Array<{ filename: string; content: Uint8Array | Buffer; contentType?: string }>;
}

async function postResend(
  payload: Record<string, unknown>,
): Promise<{ status: number; body: string }> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.RESEND_API_KEY}`,
    },
    body: JSON.stringify(payload),
  });
  return { status: res.status, body: await res.text() };
}

// If RESEND_API_KEY is missing, we log instead of send — demo-safe.
export async function send(args: SendArgs): Promise<{ ok: boolean; id?: string }> {
  if (!config.RESEND_API_KEY) {
    log.info("Email (stub, no RESEND_API_KEY)", {
      to: args.to,
      subject: args.subject,
    });
    return { ok: true };
  }

  const payload: Record<string, unknown> = {
    from: config.RESEND_FROM,
    to: args.to,
    subject: args.subject,
    html: args.html,
    text: args.text,
  };
  if (args.cc) payload.cc = args.cc;
  if (args.replyTo) payload.reply_to = args.replyTo;
  if (args.attachments && args.attachments.length > 0) {
    payload.attachments = args.attachments.map((a) => ({
      filename: a.filename,
      content: Buffer.from(a.content).toString("base64"),
      content_type: a.contentType ?? "application/octet-stream",
    }));
  }

  let { status, body } = await postResend(payload);

  // Resend test-mode (onboarding@resend.dev) only delivers to the API-key
  // owner's verified address. When that fires and RESEND_OWNER_EMAIL is set,
  // retry the send to the owner so demo notifications actually arrive, with a
  // forwarding banner that preserves the intended recipient.
  if (
    status === 403 &&
    body.includes("validation_error") &&
    config.RESEND_OWNER_EMAIL &&
    args.to.toLowerCase() !== config.RESEND_OWNER_EMAIL.toLowerCase()
  ) {
    const banner = `<div style="background:#fff7ed;border:1px solid #fed7aa;padding:10px 14px;border-radius:8px;font-size:12px;color:#9a3412;margin-bottom:14px;">Resend test-mode redirect: original recipient was <strong>${args.to}</strong>. Verify a sender domain to deliver to real members.</div>`;
    const retry = {
      ...payload,
      to: config.RESEND_OWNER_EMAIL,
      subject: `[→ ${args.to}] ${args.subject}`,
      html: banner + (args.html ?? ""),
      text: `(redirected from ${args.to})\n\n${args.text}`,
    };
    const r2 = await postResend(retry);
    if (r2.status < 300) {
      const data = JSON.parse(r2.body) as { id?: string };
      log.info("Email redirected to RESEND_OWNER_EMAIL (test mode)", {
        originalTo: args.to,
        redirectedTo: config.RESEND_OWNER_EMAIL,
        subject: args.subject,
      });
      return { ok: true, id: data.id };
    }
    status = r2.status;
    body = r2.body;
  }

  if (status >= 300) {
    log.error("Resend send failed", { status, body, to: args.to, subject: args.subject });
    return { ok: false };
  }
  const data = JSON.parse(body) as { id?: string };
  return { ok: true, id: data.id };
}

interface UserPrefs {
  email: string;
  displayName: string | null;
  prefs: { email: boolean; approvals: boolean; escalations: boolean };
}

async function loadUser(userId: string): Promise<UserPrefs | null> {
  const [row] = await sql`
    SELECT email, display_name, notification_prefs
    FROM users WHERE id = ${userId}
  `;
  if (!row) return null;
  const prefs = row.notification_prefs as UserPrefs["prefs"] | null;
  return {
    email: row.email as string,
    displayName: row.display_name as string | null,
    prefs: prefs ?? { email: true, approvals: true, escalations: true },
  };
}

function greet(user: UserPrefs): string {
  return user.displayName?.split(" ")[0] ?? "there";
}

export async function notifyCaseDetected(
  userId: string,
  caseId: string,
  insurer: string | null,
): Promise<void> {
  const user = await loadUser(userId);
  if (!user || !user.prefs.email) return;
  const subject = `New denial detected${insurer ? ` — ${insurer}` : ""}`;
  const html = `<p>Hi ${greet(user)},</p>
<p>We caught a new adverse action${insurer ? ` from <strong>${insurer}</strong>` : ""}. The agent swarm is classifying and drafting your appeal.</p>
<p><a href="https://overturn.local/?case=${caseId}">View case</a></p>`;
  await send({ to: user.email, subject, html, text: stripHtml(html) });
}

export async function notifyDraftReady(
  userId: string,
  caseId: string,
  insurer: string | null,
): Promise<void> {
  const user = await loadUser(userId);
  if (!user || !user.prefs.email || !user.prefs.approvals) return;
  const subject = `Appeal ready to review${insurer ? ` — ${insurer}` : ""}`;
  const html = `<p>Hi ${greet(user)},</p>
<p>Your appeal letter is drafted and pending approval. One click to mail it certified via Lob.</p>
<p><a href="https://overturn.local/?case=${caseId}">Review draft</a></p>`;
  await send({ to: user.email, subject, html, text: stripHtml(html) });
}

export async function notifySubmitted(
  userId: string,
  caseId: string,
  method: string,
  tracking: string | null,
): Promise<void> {
  const user = await loadUser(userId);
  if (!user || !user.prefs.email) return;
  const subject = `Appeal submitted via ${method.replace(/_/g, " ")}`;
  const html = `<p>Hi ${greet(user)},</p>
<p>Your appeal was submitted. ${tracking ? `Tracking: <code>${tracking}</code>.` : ""}</p>
<p><a href="https://overturn.local/?case=${caseId}">View case</a></p>`;
  await send({ to: user.email, subject, html, text: stripHtml(html) });
}

export async function notifyEscalated(
  userId: string,
  caseId: string,
  newTier: string,
): Promise<void> {
  const user = await loadUser(userId);
  if (!user || !user.prefs.email || !user.prefs.escalations) return;
  const subject = `Case escalated — ${newTier.replace(/_/g, " ")}`;
  const html = `<p>Hi ${greet(user)},</p>
<p>We just escalated your case to <strong>${newTier.replace(/_/g, " ")}</strong>.</p>
<p><a href="https://overturn.local/?case=${caseId}">View case</a></p>`;
  await send({ to: user.email, subject, html, text: stripHtml(html) });
}

export async function notifyResolvedWon(
  userId: string,
  caseId: string,
  recovered: number,
): Promise<void> {
  await notifyResolved(userId, caseId, "resolved_won", recovered);
}

export async function notifyResolved(
  userId: string,
  caseId: string,
  status: string,
  recovered: number | null,
): Promise<void> {
  const user = await loadUser(userId);
  if (!user || !user.prefs.email) return;
  const amount = recovered ? ` ($${Math.round(recovered).toLocaleString()} recovered)` : "";
  const subject =
    status === "resolved_won" || status === "resolved_partial"
      ? `Appeal won${amount}`
      : `Appeal closed — ${status.replace(/_/g, " ")}`;
  const html = `<p>Hi ${greet(user)},</p>
<p>Your case resolved: <strong>${status.replace(/_/g, " ")}</strong>${amount}.</p>
<p><a href="https://overturn.local/?case=${caseId}">View case</a></p>`;
  await send({ to: user.email, subject, html, text: stripHtml(html) });
}

export async function notifyPasswordReset(
  userId: string,
  resetUrl: string,
): Promise<void> {
  const user = await loadUser(userId);
  if (!user) return;
  const subject = "Reset your Overturn password";
  const html = `<p>Hi ${greet(user)},</p>
<p>We got a request to reset your Overturn password. Click the link below within 60 minutes:</p>
<p><a href="${resetUrl}">Reset password</a></p>
<p>If you didn't ask for this, ignore this email and your password stays the same.</p>`;
  await send({ to: user.email, subject, html, text: stripHtml(html) });
}

function stripHtml(s: string): string {
  return s
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
