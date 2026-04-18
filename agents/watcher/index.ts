import { Hono } from "hono";
import { createLogger } from "../../shared/logger";
import { handleGmailCheck, handleManualIngest } from "./handler";

const log = createLogger("watcher");
const app = new Hono();

app.get("/health", (c) => c.json({ status: "healthy", agent: "watcher" }));

// Manual ingest endpoint for demo — accepts raw denial text
app.post("/ingest", async (c) => {
  const body = await c.req.json();
  const result = await handleManualIngest(body);
  return c.json(result, 201);
});

// Trigger Gmail check (called by cron or manually)
app.post("/check/gmail", async (c) => {
  const results = await handleGmailCheck();
  return c.json({ processed: results.length, results });
});

const PORT = 3001;
log.info(`Watcher agent starting on port ${PORT}`);

export default {
  port: PORT,
  fetch: app.fetch,
};
