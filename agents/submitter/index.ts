import { Hono } from "hono";
import { createLogger } from "../../shared/logger";
import { subscribeEvent } from "../../shared/events";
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

const PORT = 3005;
log.info(`Submitter agent starting on port ${PORT}`);

export default {
  port: PORT,
  fetch: app.fetch,
};
