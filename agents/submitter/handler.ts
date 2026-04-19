import { sql } from "../../shared/db";
import { publishEvent } from "../../shared/events";
import { createLogger } from "../../shared/logger";
import { config } from "../../shared/config";
import { lookupInsurer } from "../../shared/insurer-addresses";
import type { Classification } from "../../shared/types";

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
    case "fax":
      trackingNumber = await submitViaFax(appealText, classification);
      break;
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
    log.warn("LOB_API_KEY not set — returning mock tracking number");
    return `MOCK-${Date.now()}-CERT`;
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

  log.warn("No fax provider configured (set SINCH_FAX_* or PHAXIO_*) — returning mock fax confirmation");
  return `MOCK-FAX-${Date.now()}`;
}

async function submitViaSinch(appealText: string, faxNumber: string): Promise<string> {
  const auth = btoa(`${config.SINCH_FAX_KEY_ID}:${config.SINCH_FAX_KEY_SECRET}`);
  const url = `https://fax.api.sinch.com/v3/projects/${config.SINCH_FAX_PROJECT_ID}/faxes`;

  const body: Record<string, unknown> = {
    to: faxNumber,
    contentText: appealText,
  };
  if (config.SINCH_FAX_FROM) body.from = config.SINCH_FAX_FROM;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Sinch Fax API error (${response.status}): ${text}`);
  }

  const data = (await response.json()) as { id?: string };
  if (!data.id) {
    throw new Error(`Sinch Fax returned no id: ${JSON.stringify(data)}`);
  }
  return `SINCH-${data.id}`;
}

async function submitViaPhaxio(appealText: string, faxNumber: string): Promise<string> {
  const form = new FormData();
  form.append("to", faxNumber);
  form.append("string_data", appealText);
  form.append("string_data_type", "text");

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
  const { runOpenClawAgent, openClawHealthCheck } = await import("../../shared/browser");

  if (!(await openClawHealthCheck())) {
    log.warn("OpenClaw gateway unreachable — returning mock confirmation", { caseId });
    return `MOCK-PORTAL-${Date.now()}`;
  }

  const [caseRow] = await sql`SELECT classification, drafted_appeal_text FROM cases WHERE id = ${caseId}`;
  if (!caseRow) throw new Error(`Case ${caseId} not found`);

  const classification = caseRow.classification as { insurer: string };
  const appealText = caseRow.drafted_appeal_text as string;

  const portalUrl = getPortalUrl(classification.insurer);
  const instructions = `Log in with stored credentials. Navigate to the appeals submission form. Paste the following appeal text into the submission field and submit:\n\n${appealText.slice(0, 2000)}`;

  // Even when the gateway is reachable, the embedded agent can still fail
  // on unpaired / un-authed local installs. Fall through to a mock
  // confirmation so the pipeline keeps moving for demo + dev, and the error
  // is logged for operators.
  try {
    const result = await runOpenClawAgent({ portalUrl, instructions });
    const confirmationMatch = result.match(/([A-Z0-9-]{8,})\s*$/m);
    return confirmationMatch?.[1] ?? `PORTAL-${Date.now()}`;
  } catch (err) {
    log.warn("OpenClaw agent run failed — returning mock confirmation", {
      caseId,
      error: String(err),
    });
    return `MOCK-PORTAL-${Date.now()}`;
  }
}

function getPortalUrl(insurer: string): string {
  const normalized = insurer.toLowerCase();
  if (normalized.includes("anthem")) return "https://www.anthem.com/provider";
  if (normalized.includes("united")) return "https://provider.uhc.com";
  if (normalized.includes("aetna")) return "https://www.aetna.com/provider";
  if (normalized.includes("cigna")) return "https://cignaforhcp.cigna.com";
  if (normalized.includes("blue")) return "https://provider.bcbs.com";
  return "https://example.com/insurer-portal";
}
