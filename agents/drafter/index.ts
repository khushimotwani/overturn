import { Hono } from "hono";
import { createLogger } from "../../shared/logger";
import { subscribeEvent } from "../../shared/events";
import { handleDraft } from "./handler";

const log = createLogger("drafter");
const app = new Hono();

app.get("/health", (c) => c.json({ status: "healthy", agent: "drafter" }));

app.post("/draft", async (c) => {
  const { caseId } = await c.req.json();
  const result = await handleDraft(caseId);
  return c.json(result);
});

subscribeEvent("case.researched", async (data) => {
  log.info("Received researched case for drafting", { caseId: data.caseId });
  await handleDraft(data.caseId);
});

const PORT = 3004;
log.info(`Drafter agent starting on port ${PORT}`);

export default {
  port: PORT,
  fetch: app.fetch,
};
