import { sql } from "../../shared/db";
import { publishEvent } from "../../shared/events";
import { createLogger } from "../../shared/logger";
import { config } from "../../shared/config";
import { lookupInsurer } from "../../shared/insurer-addresses";
import type { Classification } from "../../shared/types";
import { renderAppealPdf } from "../../shared/pdf";

const log = createLogger("submitter");

export async function handleSubmission(
  caseId: string,
  method?: string,
): Promise<{ caseId: string; trackingNumber: string | null; method: string }> {
  const [caseRow] = await sql`SELECT * FROM cases WHERE id = ${caseId}`;
  if (!caseRow) {
    throw new Error(`Case ${caseId} not found`);
  }

  if (!caseRow.drafted_appeal_text) {
    throw new Error(`Case ${caseId} has no drafted appeal — run drafter first`);
  }

  const submissionMethod = method ?? "certified_mail";

  log.info("Submitting appeal", { caseId, method: submissionMethod });

  await sql`UPDATE cases SET status = 'submitting' WHERE id = ${caseId}`;

  let trackingNumber: string | null = null;

  const appealText = caseRow.drafted_appeal_text as string;
  const classification = caseRow.classification as Classification | null;
  const userRow = await sql`SELECT * FROM users WHERE id = ${caseRow.user_id}`;
  const user = userRow[0] ?? null;

  switch (submissionMethod) {
    case "certified_mail":
      trackingNumber = await submitViaLob(appealText, classification, user);
      break;
    case "fax": {
      const contact = lookupInsurer(classification?.insurer ?? "");
      if (!contact.fax) {
        log.warn("No fax number for insurer — falling back to certified_mail", { insurer: contact.name });
        trackingNumber = await submitViaLob(appealText, classification, user);
        await sql`UPDATE cases SET submission_method = 'certified_mail' WHERE id = ${caseId}`;
      } else {
        trackingNumber = await submitViaFax(appealText, classification);
      }
      break;
    }
    case "portal":
      trackingNumber = await submitViaPortal(caseId);
      break;
    default:
      throw new Error(`Unknown submission method: ${submissionMethod}`);
  }

  await sql`
    UPDATE cases SET
      status = 'submitted',
      submission_method = ${submissionMethod},
      submitted_at = NOW(),
      tracking_number = ${trackingNumber}
    WHERE id = ${caseId}
  `;

  await sql`
    INSERT INTO events (case_id, agent_name, event_type, payload)
    VALUES (${caseId}, 'submitter', 'case_submitted', ${JSON.stringify({
      method: submissionMethod,
      trackingNumber,
    })})
  `;

  await publishEvent("case.submitted", {
    caseId,
    method: submissionMethod,
    trackingNumber,
  });

  try {
    const { notifySubmitted } = await import("../../shared/email");
    await notifySubmitted(
      caseRow.user_id as string,
      caseId,
      submissionMethod,
      trackingNumber,
    );
  } catch (err) {
    log.warn("notifySubmitted failed", { error: String(err) });
  }

  log.info("Submission complete", { caseId, method: submissionMethod, trackingNumber });

  return { caseId, trackingNumber, method: submissionMethod };
}

async function submitViaLob(
  appealText: string,
  classification: Classification | null,
  user: Record<string, unknown> | null,
): Promise<string> {
  if (!config.LOB_API_KEY) {
    throw new Error("LOB_API_KEY not set. Add a Lob key to .env to send certified mail.");
  }

  const contact = lookupInsurer(classification?.insurer ?? "");
  const from = resolveFromAddress(user);

  const html = `<html><body><pre style="font-family: Georgia, serif; font-size: 11pt; white-space: pre-wrap; margin: 0.5in;">${escapeHtml(appealText)}</pre></body></html>`;

  // Lob caps inline HTML in the JSON `file` field at 10000 chars. Appeals
  // routinely exceed that, so upload HTML as a multipart file blob which has
  // no size cap. Everything else stays in form fields.
  const form = new FormData();
  form.append("description", "Healthcare Appeal Letter");
  form.append("to[name]", contact.mailName);
  form.append("to[address_line1]", contact.address1);
  if (contact.address2) form.append("to[address_line2]", contact.address2);
  form.append("to[address_city]", contact.city);
  form.append("to[address_state]", contact.state);
  form.append("to[address_zip]", contact.zip);
  form.append("from[name]", from.name);
  form.append("from[address_line1]", from.line1);
  if (from.line2) form.append("from[address_line2]", from.line2);
  form.append("from[address_city]", from.city);
  form.append("from[address_state]", from.state);
  form.append("from[address_zip]", from.zip);
  form.append("color", "false");
  form.append("extra_service", "certified");
  form.append("use_type", "operational");
  form.append("file", new Blob([html], { type: "text/html" }), "appeal.html");

  const response = await fetch("https://api.lob.com/v1/letters", {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${config.LOB_API_KEY}:`)}`,
    },
    body: form,
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Lob API error (${response.status}): ${body}`);
  }

  const data = (await response.json()) as { id: string; tracking_number?: string };
  return data.tracking_number ?? data.id;
}

async function submitViaFax(
  appealText: string,
  classification: Classification | null,
): Promise<string> {
  const contact = lookupInsurer(classification?.insurer ?? "");
  if (!contact.fax) {
    throw new Error(`No fax number on file for ${contact.name}. Use certified_mail instead.`);
  }

  if (config.SINCH_FAX_KEY_ID && config.SINCH_FAX_KEY_SECRET && config.SINCH_FAX_PROJECT_ID) {
    return submitViaSinch(appealText, contact.fax);
  }

  if (config.PHAXIO_API_KEY && config.PHAXIO_API_SECRET) {
    return submitViaPhaxio(appealText, contact.fax);
  }

  throw new Error(
    "No fax provider configured. Set SINCH_FAX_KEY_ID/SECRET/PROJECT_ID or PHAXIO_API_KEY/SECRET in .env.",
  );
}

async function submitViaSinch(appealText: string, faxNumber: string): Promise<string> {
  const auth = btoa(`${config.SINCH_FAX_KEY_ID}:${config.SINCH_FAX_KEY_SECRET}`);
  const url = `https://fax.api.sinch.com/v3/projects/${config.SINCH_FAX_PROJECT_ID}/faxes`;

  // Sinch v3 rejects text/html bodies; it wants a real document upload.
  const pdfBytes = await renderAppealPdf(appealText, "Healthcare Appeal Letter");

  const form = new FormData();
  form.append("to", faxNumber);
  if (config.SINCH_FAX_FROM) form.append("from", config.SINCH_FAX_FROM);
  form.append("file", new Blob([pdfBytes], { type: "application/pdf" }), "appeal.pdf");

  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}` },
    body: form,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Sinch Fax API error (${response.status}): ${text}`);
  }

  const data = (await response.json()) as { id?: string; status?: string };
  if (!data.id) {
    throw new Error(`Sinch Fax returned no id: ${JSON.stringify(data)}`);
  }
  return `SINCH-${data.id}`;
}

async function submitViaPhaxio(appealText: string, faxNumber: string): Promise<string> {
  const pdfBytes = await renderAppealPdf(appealText, "Healthcare Appeal Letter");

  const form = new FormData();
  form.append("to", faxNumber);
  form.append("file", new Blob([pdfBytes], { type: "application/pdf" }), "appeal.pdf");

  const auth = btoa(`${config.PHAXIO_API_KEY}:${config.PHAXIO_API_SECRET}`);

  const response = await fetch("https://api.phaxio.com/v2.1/faxes", {
    method: "POST",
    headers: { Authorization: `Basic ${auth}` },
    body: form,
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Phaxio API error (${response.status}): ${body}`);
  }

  const data = (await response.json()) as { success: boolean; data?: { id: number } };
  if (!data.success || !data.data) {
    throw new Error(`Phaxio returned non-success: ${JSON.stringify(data)}`);
  }

  return `PHAXIO-${data.data.id}`;
}

interface FromAddress {
  name: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  zip: string;
}

function resolveFromAddress(user: Record<string, unknown> | null): FromAddress {
  const line1 = (user?.address_line1 as string | null) ?? null;
  const city = (user?.address_city as string | null) ?? null;
  const state = (user?.address_state as string | null) ?? null;
  const zip = (user?.address_zip as string | null) ?? null;
  const fullName = (user?.full_name as string | null) ?? null;
  const email = (user?.email as string | null) ?? null;
  const name = fullName?.trim() || email || "Overturn on behalf of Patient";

  if (line1 && city && state && zip) {
    return {
      name,
      line1,
      line2: (user?.address_line2 as string | null) ?? undefined,
      city,
      state,
      zip,
    };
  }

  log.warn(
    "User mailing address missing — Lob letter will ship with Overturn demo return address. Set address in Settings before production use.",
    { userId: user?.id },
  );
  return {
    name,
    line1: "123 Main St",
    city: "Princeton",
    state: "NJ",
    zip: "08540",
  };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function submitViaPortal(caseId: string): Promise<string> {
  const [caseRow] = await sql`
    SELECT classification, drafted_appeal_text, user_id FROM cases WHERE id = ${caseId}
  `;
  if (!caseRow) throw new Error(`Case ${caseId} not found`);

  const classification = caseRow.classification as Classification | null;
  const appealText = caseRow.drafted_appeal_text as string;
  const userId = caseRow.user_id as string;
  const contact = lookupInsurer(classification?.insurer ?? "");

  // Render the appeal as a PDF the member can upload straight into the
  // insurer's portal. Email the PDF + the portal deep-link to the member
  // so there's a real deliverable with a real tracking id (Resend id).
  const pdfBytes = await renderAppealPdf(appealText, "Healthcare Appeal Letter");

  const [userRow] = await sql`SELECT email, display_name FROM users WHERE id = ${userId}`;
  if (!userRow) throw new Error(`User ${userId} not found`);
  const memberEmail = userRow.email as string;
  const portalUrl = contact.portalUrl ?? "https://www.google.com/search?q=insurer+appeals+portal";

  const { send } = await import("../../shared/email");
  const subject = `Your Overturn appeal is ready to upload — ${contact.name}`;
  const text = [
    `Your appeal letter is attached as a PDF.`,
    ``,
    `Upload it to ${contact.name}'s member portal: ${portalUrl}`,
    ``,
    `If the portal is down or you prefer, you can also:`,
    `- Fax to ${contact.fax ?? "—"}`,
    `- Mail to ${contact.mailName}, ${contact.address1}, ${contact.city}, ${contact.state} ${contact.zip}`,
    ``,
    `The full text of the appeal is below for your records.`,
    ``,
    `———`,
    appealText,
  ].join("\n");
  const html = `
    <p>Your appeal letter is attached as a PDF and ready to upload.</p>
    <p><a href="${portalUrl}" style="background:#1f6f4a;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;">Open ${contact.name} portal →</a></p>
    <p>If the portal is down:<br/>
    Fax: <code>${contact.fax ?? "—"}</code><br/>
    Mail: ${contact.mailName}, ${contact.address1}, ${contact.city}, ${contact.state} ${contact.zip}</p>
    <p>Tracking id: <code>PORTAL-${caseId.slice(0, 8).toUpperCase()}</code></p>
  `;

  const result = await send({
    to: memberEmail,
    subject,
    html,
    text,
    attachments: [
      {
        filename: "appeal.pdf",
        content: pdfBytes,
        contentType: "application/pdf",
      },
    ],
  });

  if (!result.ok) throw new Error("Portal delivery (email) failed");
  const tracking = result.id ? `PORTAL-${result.id}` : `PORTAL-${caseId.slice(0, 8).toUpperCase()}`;
  log.info("Portal appeal delivered via email", {
    caseId,
    to: memberEmail,
    portalUrl,
    resendId: result.id ?? null,
  });
  return tracking;
}
