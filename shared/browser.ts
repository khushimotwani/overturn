import { spawn } from "bun";
import { createLogger } from "./logger";

const log = createLogger("browser");

// OpenClaw wrapper — uses local OpenClaw gateway (port 18789) via CLI subprocess.
// Gateway install: `bun add -g openclaw@latest && openclaw onboard --install-daemon --accept-risk`.
// Docs: https://docs.openclaw.ai/tools/browser

interface PortalTaskOptions {
  portalUrl: string;
  instructions: string;
  timeoutMs?: number;
}

export async function runOpenClawAgent(options: PortalTaskOptions): Promise<string> {
  const { portalUrl, instructions, timeoutMs = 120_000 } = options;

  const fullPrompt = `Browser task. Navigate to ${portalUrl}. ${instructions} Return any confirmation or reference number on the final page as the last line of your response.`;

  log.info("Dispatching OpenClaw agent", { portalUrl });

  // OpenClaw >= 2026.4 requires --agent / --to / --session-id to pick a routing
  // target. `main` is the default workspace agent created by `openclaw onboard`.
  const proc = spawn({
    cmd: ["openclaw", "agent", "--agent", "main", "--message", fullPrompt, "--json"],
    stdout: "pipe",
    stderr: "pipe",
    timeout: timeoutMs,
  });

  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);

  if (exitCode !== 0) {
    throw new Error(
      `OpenClaw agent failed (exit ${exitCode}): ${stderr}. Gateway must be running on 18789 — check \`launchctl list | grep openclaw\`.`,
    );
  }

  try {
    const parsed = JSON.parse(stdout) as { output?: string; response?: string };
    return parsed.output ?? parsed.response ?? stdout.trim();
  } catch {
    return stdout.trim();
  }
}

export async function openClawHealthCheck(): Promise<boolean> {
  try {
    const response = await fetch("http://127.0.0.1:18789", { signal: AbortSignal.timeout(2000) });
    return response.status < 500;
  } catch {
    return false;
  }
}
