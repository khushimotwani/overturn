import { Hono } from "hono";
import { createLogger } from "../../shared/logger";
import { subscribeEvent } from "../../shared/events";
import { handleClassification } from "./handler";

const log = createLogger("classifier");
const app = new Hono();

app.get("/health", (c) => c.json({ status: "healthy", agent: "classifier" }));

// Manual classification endpoint
app.post("/classify", async (c) => {
  const { caseId } = await c.req.json();
  const result = await handleClassification(caseId);
  return c.json(result);
});

// Subscribe to watcher events
subscribeEvent("adverse_action.detected", async (data) => {
  log.info("Received adverse action for classification", { caseId: data.caseId });
  await handleClassification(data.caseId);
});

const PORT = 3002;
log.info(`Classifier agent starting on port ${PORT}`);

export default {
  port: PORT,
  fetch: app.fetch,
};
