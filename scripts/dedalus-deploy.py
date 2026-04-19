#!/usr/bin/env python3
"""Deploy Overturn agents to Dedalus Containers."""

import json
import os
import time
import uuid
import sys
import urllib.request
import urllib.error

LIVE_KEY = os.environ.get("DEDALUS_API_KEY", "")
BASE = "https://dcs.dedaluslabs.ai/v1"

def req(method, path, body=None, idempotent=False):
    url = f"{BASE}{path}"
    data = json.dumps(body).encode() if body else None
    headers = {
        "Authorization": f"Bearer {LIVE_KEY}",
        "Content-Type": "application/json",
    }
    if idempotent:
        headers["Idempotency-Key"] = str(uuid.uuid4())
    r = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(r, timeout=30) as resp:
            return json.loads(resp.read())
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        print(f"HTTP {e.code}: {body}", file=sys.stderr)
        raise

def create_machine(vcpu=1, memory_mib=1024, storage_gib=10):
    return req("POST", "/machines", {"vcpu": vcpu, "memory_mib": memory_mib, "storage_gib": storage_gib}, idempotent=True)

def run_cmd(machine_id, cmd, timeout_ms=120_000):
    body = {"command": ["/bin/bash", "-c", cmd], "timeout_ms": timeout_ms}
    resp = req("POST", f"/machines/{machine_id}/executions", body, idempotent=True)
    exec_id = resp["execution_id"]
    # Poll until done
    for _ in range(60):
        time.sleep(3)
        status = req("GET", f"/machines/{machine_id}/executions/{exec_id}")
        if status["status"] in ("succeeded", "failed"):
            out = req("GET", f"/machines/{machine_id}/executions/{exec_id}/output")
            return status["status"], out.get("stdout", ""), out.get("stderr", "")
    return "timeout", "", ""

def list_machines():
    return req("GET", "/machines")

def delete_machine(machine_id):
    return req("DELETE", f"/machines/{machine_id}")

if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "list"

    if cmd == "list":
        machines = list_machines()
        print(json.dumps(machines, indent=2))

    elif cmd == "test":
        machine_id = sys.argv[2]
        print(f"Testing machine {machine_id}...")
        status, stdout, stderr = run_cmd(machine_id, "echo test > /home/machine/test.txt && echo 'writable' && ls /home/machine/ && df -h /home/machine/")
        print(f"Status: {status}")
        print(f"Stdout: {stdout}")
        print(f"Stderr: {stderr}")

    elif cmd == "create":
        print("Creating Dedalus machine...")
        m = create_machine(vcpu=2, memory_mib=4096, storage_gib=20)
        print(f"Machine ID: {m['machine_id']}")
        print(f"Status: {m['status']['phase']}")

    elif cmd == "setup":
        machine_id = sys.argv[2]
        print(f"Setting up machine {machine_id}...")
        # Check what's writable
        status, out, err = run_cmd(machine_id, "ls /home/machine/ 2>&1 && echo 'HOME_OK' && ls /tmp/")
        print(f"  Filesystem check: {status}")
        print(f"  {out[:200]}")

        # Try installing bun to home dir
        status, out, err = run_cmd(machine_id,
            "export BUN_INSTALL=/home/machine/.bun && curl -fsSL https://bun.sh/install | bash 2>&1 && echo 'BUN_OK'",
            timeout_ms=180_000
        )
        print(f"  Bun install: {status}")
        print(f"  {out[-300:]}")
        if err:
            print(f"  ERR: {err[:200]}")

    elif cmd == "deploy-agent":
        machine_id = sys.argv[2]
        agent_name = sys.argv[3]
        port = sys.argv[4]
        print(f"Deploying {agent_name} on {machine_id}:{port}...")

        # Read env file
        with open("/Users/khushi/Documents/GitHub/overturn/.env") as f:
            env_lines = [l.strip() for l in f if l.strip() and not l.startswith("#")]

        # Override DB/Redis to localhost (for standalone machine with local infra)
        env_content = "\n".join(env_lines)

        # Upload env file
        b64_env = __import__("base64").b64encode(env_content.encode()).decode()
        status, out, err = run_cmd(machine_id,
            f"echo '{b64_env}' | base64 -d > /home/machine/.env && echo 'ENV_OK'"
        )
        print(f"  Env upload: {status} - {out.strip()}")

        print(f"Done. Machine {machine_id} has agent {agent_name} configured.")

    else:
        print(f"Unknown command: {cmd}")
        sys.exit(1)
