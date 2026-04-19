import { Hono } from "hono";
import { createLogger } from "../../shared/logger";
import { startSpectrum } from "../../shared/imessage";
import {
  handleGmailAuthUrl,
  handleGmailCallback,
  handleGmailCheck,
  handleImessageCheck,
  handleKnotCheck,
  handleManualIngest,
} from "./handler";

const log = createLogger("watcher");
const app = new Hono();

// Spectrum iMessage stream is long-lived; kick it off at boot so inbound
// messages land in the buffer before the first /check/imessage poll arrives.
startSpectrum().catch((err) => {
  log.warn("Spectrum iMessage bootstrap failed", { error: String(err) });
});

app.get("/health", (c) => c.json({ status: "healthy", agent: "watcher" }));

app.post("/ingest", async (c) => {
  const body = await c.req.json();
  const result = await handleManualIngest(body);
  return c.json(result, 201);
});

app.get("/auth/gmail/url", (c) => {
  const userId = c.req.query("userId");
  if (!userId) return c.json({ error: "userId query param required" }, 400);
  return c.json(handleGmailAuthUrl(userId));
});

app.get("/auth/gmail/callback", async (c) => {
  const code = c.req.query("code");
  const userId = c.req.query("state");
  if (!code || !userId) {
    return c.json({ error: "code and state query params required" }, 400);
  }
  const result = await handleGmailCallback({ userId, code });
  return c.json(result);
});

app.post("/check/gmail", async (c) => {
  const userId = c.req.query("userId") ?? undefined;
  const results = await handleGmailCheck(userId);
  return c.json({ processed: results.length, results });
});

app.post("/check/knot", async (c) => {
  const userId = c.req.query("userId") ?? undefined;
  const results = await handleKnotCheck(userId);
  return c.json({ processed: results.length, results });
});

app.post("/check/imessage", async (c) => {
  const userId = c.req.query("userId") ?? undefined;
  const results = await handleImessageCheck(userId);
  return c.json({ processed: results.length, results });
});

const PORT = 3001;
log.info(`Watcher agent starting on port ${PORT}`);

export default {
  port: PORT,
  fetch: app.fetch,
};
