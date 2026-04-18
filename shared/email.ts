import { config } from "./config";
import { sql } from "./db";
import { createLogger } from "./logger";

const log = createLogger("email");

interface SendArgs {
  to: string;
  subject: string;
  html: string;
  text: string;
}

// If RESEND_API_KEY is missing, we log instead of send — demo-safe.
async function send(args: SendArgs): Promise<{ ok: boolean; id?: string }> {
  if (!config.RESEND_API_KEY) {
    log.info("Email (stub, no RESEND_API_KEY)", {
      to: args.to,
      subject: args.subject,
    });
    return { ok: true };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: config.RESEND_FROM,
      to: args.to,
      subject: args.subject,
      html: args.html,
      text: args.text,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    log.error("Resend send failed", { status: res.status, body });
    return { ok: false };
  }
  const data = (await res.json()) as { id?: string };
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
