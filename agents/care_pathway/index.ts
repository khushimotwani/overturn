import { Hono } from "hono";
import { createLogger } from "../../shared/logger";
import { subscribeEvent } from "../../shared/events";
import { handleCarePathway } from "./handler";

const log = createLogger("care_pathway");
const app = new Hono();

app.get("/health", (c) => c.json({ status: "healthy", agent: "care_pathway" }));

app.post("/run", async (c) => {
  const { caseId } = await c.req.json();
  const result = await handleCarePathway(caseId);
  return c.json(result);
});

subscribeEvent("case.triaged", async (data) => {
  if (data.urgency === "routine") return;
  log.info("Triaged case received — executing care pathway", {
    caseId: data.caseId,
    urgency: data.urgency,
  });
  try {
    await handleCarePathway(data.caseId);
  } catch (err) {
    log.error("Care pathway failed", { caseId: data.caseId, error: String(err) });
  }
});

const PORT = 3007;
log.info(`Care Pathway agent starting on port ${PORT}`);

export default {
  port: PORT,
  fetch: app.fetch,
};
