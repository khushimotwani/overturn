import { Hono } from "hono";
import { sql } from "../../shared/db";
import { createLogger } from "../../shared/logger";
import { subscribeEvent } from "../../shared/events";
import { recommendMethod } from "../../shared/recommend";
import type { Classification } from "../../shared/types";
import { handleSubmission } from "./handler";

const log = createLogger("submitter");
const app = new Hono();

app.get("/health", (c) => c.json({ status: "healthy", agent: "submitter" }));

app.post("/submit", async (c) => {
  const { caseId, method } = await c.req.json();
  const result = await handleSubmission(caseId, method);
  return c.json(result);
});

subscribeEvent("case.approved", async (data) => {
  log.info("Received approved case for submission", { caseId: data.caseId });
  await handleSubmission(data.caseId, data.method);
});

// Auto-submit every drafted case. The drafter now hands off directly to the
// submitter — there's no human gate at the drafter stage. Human review happens
// *after* submission, in the admin "insurer decision" queue.
subscribeEvent("case.drafted", async (data) => {
  try {
    const [row] = await sql`
      SELECT classification, type FROM cases WHERE id = ${data.caseId}
    `;
    if (!row) return;
    const classification = row.classification as Classification | null;
    const method = recommendMethod(classification, row.type as string);
    log.info("Auto-submitting drafted case", { caseId: data.caseId, method });
    await handleSubmission(data.caseId, method);
  } catch (err) {
    log.error("Auto-submit after draft failed", {
      caseId: data.caseId,
      error: String(err),
    });
  }
});

const PORT = 3005;
log.info(`Submitter agent starting on port ${PORT}`);

export default {
  port: PORT,
  fetch: app.fetch,
};
