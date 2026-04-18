import { Hono } from "hono";
import { createLogger } from "../../shared/logger";
import { subscribeEvent } from "../../shared/events";
import { handleResearch } from "./handler";

const log = createLogger("researcher");
const app = new Hono();

app.get("/health", (c) => c.json({ status: "healthy", agent: "researcher" }));

app.post("/research", async (c) => {
  const { caseId } = await c.req.json();
  const result = await handleResearch(caseId);
  return c.json(result);
});

subscribeEvent("case.classified", async (data) => {
  log.info("Received classified case for research", { caseId: data.caseId });
  await handleResearch(data.caseId);
});

const PORT = 3003;
log.info(`Researcher agent starting on port ${PORT}`);

export default {
  port: PORT,
  fetch: app.fetch,
};
