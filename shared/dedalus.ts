import Dedalus from "dedalus-labs";
import { createLogger } from "./logger";

const log = createLogger("dedalus");

const LIVE_KEY = process.env.DEDALUS_API_KEY ?? "";

export interface AgentMachine {
  machineId: string;
  agentName: string;
  port: number;
  status: string;
  createdAt: string;
}

// Agent → port mapping mirroring docker-compose
export const AGENT_PORTS: Record<string, number> = {
  gateway: 3010,
  watcher: 3001,
  classifier: 3002,
  researcher: 3003,
  drafter: 3004,
  submitter: 3005,
  escalator: 3006,
  care_pathway: 3007,
};

export function dedalusClient(): Dedalus {
  return new Dedalus({ apiKey: LIVE_KEY });
}

export async function listMachines(): Promise<AgentMachine[]> {
  if (!LIVE_KEY) return [];
  try {
    const client = dedalusClient();
    const machines = await client.machines.list();
    return (machines as unknown as Array<{ machine_id: string; status?: { phase?: string }; created_at?: string }>).map((m) => ({
      machineId: m.machine_id,
      agentName: "unknown",
      port: 0,
      status: m.status?.phase ?? "unknown",
      createdAt: m.created_at ?? "",
    }));
  } catch (err) {
    log.warn("Dedalus list failed", { error: String(err) });
    return [];
  }
}

export async function createAgentMachine(agentName: string): Promise<AgentMachine | null> {
  if (!LIVE_KEY) return null;
  try {
    const client = dedalusClient();
    const m = await client.machines.create({ vcpu: 1, memory_mib: 512, storage_gib: 10 });
    const machine = m as unknown as { machine_id: string; status?: { phase?: string } };
    log.info("Created Dedalus machine", { agentName, machineId: machine.machine_id });
    return {
      machineId: machine.machine_id,
      agentName,
      port: AGENT_PORTS[agentName] ?? 0,
      status: machine.status?.phase ?? "running",
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    log.error("Failed to create Dedalus machine", { agentName, error: String(err) });
    return null;
  }
}

export async function getMachineStatus(machineId: string): Promise<string> {
  if (!LIVE_KEY) return "unknown";
  try {
    const client = dedalusClient();
    const m = await client.machines.retrieve(machineId) as unknown as { status?: { phase?: string } };
    return m.status?.phase ?? "unknown";
  } catch {
    return "unknown";
  }
}

export async function runOnMachine(machineId: string, cmd: string): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  if (!LIVE_KEY) throw new Error("No DEDALUS_API_KEY set");
  const client = dedalusClient();
  const exec = await client.machines.executions.create(machineId, {
    command: ["/bin/bash", "-c", cmd],
    timeout_ms: 120_000,
  } as never) as unknown as { execution_id: string };

  // Poll for completion
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const status = await client.machines.executions.retrieve(machineId, exec.execution_id) as unknown as { status: string; exit_code?: number };
    if (status.status === "succeeded" || status.status === "failed") {
      const out = await client.machines.executions.output(machineId, exec.execution_id) as unknown as { stdout?: string; stderr?: string };
      return { stdout: out.stdout ?? "", stderr: out.stderr ?? "", exitCode: status.exit_code ?? 0 };
    }
  }
  throw new Error("Execution timed out");
}

export async function healthCheck(): Promise<{ ok: boolean; machineCount: number }> {
  if (!LIVE_KEY) return { ok: false, machineCount: 0 };
  try {
    const machines = await listMachines();
    return { ok: true, machineCount: machines.length };
  } catch {
    return { ok: false, machineCount: 0 };
  }
}
