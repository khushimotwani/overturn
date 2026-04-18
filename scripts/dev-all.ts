import { spawn } from "bun";

const AGENTS = [
  { name: "gateway", port: 3010 },
  { name: "watcher", port: 3001 },
  { name: "classifier", port: 3002 },
  { name: "researcher", port: 3003 },
  { name: "drafter", port: 3004 },
  { name: "submitter", port: 3005 },
  { name: "escalator", port: 3006 },
];

const procs = AGENTS.map(({ name }) => {
  console.log(`▶ starting ${name}`);
  return spawn({
    cmd: ["bun", "run", "--watch", `agents/${name}/index.ts`],
    stdout: "inherit",
    stderr: "inherit",
    env: { ...process.env },
  });
});

const shutdown = () => {
  console.log("\n▣ shutting down all agents");
  for (const p of procs) p.kill();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

await Promise.all(procs.map((p) => p.exited));
