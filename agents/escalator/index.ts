import { Hono } from "hono";
import { createLogger } from "../../shared/logger";
import { handleEscalationCheck } from "./handler";

const log = createLogger("escalator");
const app = new Hono();

app.get("/health", (c) => c.json({ status: "healthy", agent: "escalator" }));

// Trigger escalation check (called by cron or manually)
app.post("/check", async (c) => {
  const results = await handleEscalationCheck();
  return c.json({ escalated: results.length, results });
});

// For demo: force-escalate a specific case
app.post("/escalate/:caseId", async (c) => {
  const { caseId } = c.req.param();
  const { handleForceEscalate } = await import("./handler");
  const result = await handleForceEscalate(caseId);
  return c.json(result);
});

const PORT = 3006;
log.info(`Escalator agent starting on port ${PORT}`);

export default {
  port: PORT,
  fetch: app.fetch,
};
