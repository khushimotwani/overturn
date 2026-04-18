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

// Nightly-ish sweep: every 30 min poll overdue cases.
const SWEEP_MS = Number(process.env.ESCALATOR_SWEEP_MS ?? 30 * 60 * 1000);
let sweeping = false;

async function sweep() {
  if (sweeping) return;
  sweeping = true;
  try {
    const results = await handleEscalationCheck();
    if (results.length > 0) {
      log.info("Nightly sweep escalated cases", { count: results.length });
    }
  } catch (err) {
    log.error("Sweep failed", { error: String(err) });
  } finally {
    sweeping = false;
  }
}

if (process.env.NODE_ENV !== "test") {
  setTimeout(sweep, 30_000);
  setInterval(sweep, SWEEP_MS);
}

export default {
  port: PORT,
  fetch: app.fetch,
};
