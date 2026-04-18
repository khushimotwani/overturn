# Overturn

Autonomous agent swarm that fights adverse healthcare actions end-to-end: claim denials, prior auth rejections, surprise bills, billing errors.

## Quick Start (any machine)

```bash
# 1. One-shot setup (installs Bun, Docker via colima on Mac, brings up infra, migrates, seeds)
bash scripts/setup.sh

# 2. Fill K2_API_KEY in .env
open -e .env

# 3. Run agents
bun run dev:all
```

Manual version:

```bash
bun install
cp .env.example .env        # fill in K2_API_KEY minimum
bun run docker:up           # postgres + redis in docker
bun run db:migrate
bun run db:seed
bun run dev:all
```

## Portability (dev machine → demo laptop)

**All infrastructure runs in Docker. Zero brew/apt/pkg dependencies.** Works identically on macOS (colima), Linux (Docker Engine), Windows WSL2.

### Port to a new machine

```bash
# On current machine — snapshot everything
bun run backup
# → backups/overturn-YYYYMMDD-HHMMSS.tar.gz (includes DB, Redis, .env)

# Copy the archive to demo laptop, then:
git clone <repo> overturn && cd overturn
bash scripts/setup.sh
bun run restore backups/overturn-YYYYMMDD-HHMMSS.tar.gz
bun run dev:all
```

### What's portable

| Layer | Mechanism | Portable? |
|---|---|---|
| Runtime | Bun via curl script | ✅ any OS |
| DB | `pgvector/pgvector:pg17` Docker image | ✅ any Docker host |
| Redis | `redis:7-alpine` Docker image | ✅ any Docker host |
| DB state | `backup.sh` → `pg_dump` in archive | ✅ portable sql |
| Redis state | `backup.sh` → `.rdb` snapshot | ✅ portable binary |
| Code | Bun lockfile + git | ✅ reproducible |
| Env | `.env` in backup archive | ⚠️ secrets — handle carefully |

### Alternative: zero-install cloud path

If demo laptop can't run Docker, swap `.env` URLs to managed services:

```
DATABASE_URL=postgres://...@ep-xyz.neon.tech/overturn?sslmode=require
REDIS_URL=rediss://default:token@us1.upstash.io:6379
```

No code changes. Neon (Postgres + pgvector) + Upstash (Redis) both have free tiers.

## Architecture

Six agents + gateway, event-driven via Redis pub/sub, state in Postgres + pgvector.

```
Watcher → Classifier → Researcher → Drafter → [user approves] → Submitter → Escalator
  3001      3002          3003        3004                         3005        3006
                              Gateway: 3010
```

| Agent | Port | Role |
|-------|------|------|
| Watcher | 3001 | Ingest Gmail/USPS/Knot, detect adverse actions |
| Classifier | 3002 | K2 Think V2 — map denial to legal framework |
| Researcher | 3003 | pgvector precedent search + policy clauses |
| Drafter | 3004 | Formal appeal generation with citations |
| Submitter | 3005 | Lob (certified mail) / Phaxio (fax) / OpenClaw (portal) |
| Escalator | 3006 | External review, state commissioner, state AG |
| Gateway | 3010 | REST API for frontend |

## Tech Stack

- **Runtime:** Bun 1.x
- **Language:** TypeScript strict
- **HTTP:** Hono
- **DB:** postgresjs + pgvector
- **Cache/Events:** ioredis (pub/sub)
- **Validation:** zod
- **LLM:** K2 Think V2 (primary), Claude Sonnet 4.6 (backup)
- **Containers:** Docker, `oven/bun:1` base

## Repo Layout

```
agents/
  gateway/       REST API
  watcher/       Ingestion
  classifier/    K2 reasoning
  researcher/    Precedent search
  drafter/       Appeal generation
  submitter/     Lob/Phaxio/OpenClaw
  escalator/     Auto-escalation
shared/
  config.ts      zod-validated env
  db.ts          postgresjs client
  redis.ts       ioredis client
  events.ts      typed pub/sub
  llm.ts         K2 + Claude abstraction
  logger.ts      structured JSON logging
  types.ts       all shared types
  schema.sql     DB source of truth
  prompts/       LLM templates per agent
scripts/         migrate, seed, dev-all
tests/
  fixtures/      sample denials for demo
  integration/   end-to-end flow
docker/          per-agent Dockerfile
```

## Commands

| Command | Purpose |
|---------|---------|
| `bun run dev` | Gateway only |
| `bun run dev:all` | All 7 services via `scripts/dev-all.ts` |
| `bun run dev:<agent>` | Single agent (watch mode) |
| `bun run test` | `bun:test` unit tests |
| `INTEGRATION=1 bun run test` | Include integration tests |
| `bun run db:migrate` | Apply schema |
| `bun run db:seed` | Demo user + 5 precedents |
| `bun run db:reset` | Drop all tables (destructive) |
| `bun run demo:reset` | Clear demo user's cases only |
| `bun run seed:precedents` | Load JSON files from `seed/precedents/` with embeddings |
| `bun run lint` / `lint:fix` | Biome |
| `bun run typecheck` | tsc noEmit |
| `bun run docker:up` | Full stack in Docker |

## Demo Flow (Local)

```bash
# 1. Start infra + agents
docker compose up -d postgres redis
bun run dev:all

# 2. Ingest a sample denial
curl -X POST http://localhost:3001/ingest \
  -H 'Content-Type: application/json' \
  -d @- <<EOF
{
  "userId": "00000000-0000-0000-0000-000000000001",
  "rawText": "$(cat tests/fixtures/sample-denial-1.txt | jq -Rs .)",
  "source": "gmail"
}
EOF

# 3. Watch the pipeline flow
# Watcher publishes → Classifier picks up → Researcher → Drafter
# Each agent logs progress as structured JSON

# 4. Check case status
curl http://localhost:3010/api/cases/<CASE_ID>

# 5. Approve + submit (demo)
curl -X POST http://localhost:3005/submit \
  -H 'Content-Type: application/json' \
  -d '{"caseId": "<CASE_ID>", "method": "certified_mail"}'
```

## Rules

- See `CLAUDE.md` — Claude Code project rules
- See `.cursorrules` — Cursor IDE rules
- No classes (except `Error`). No `any`. No default exports. No barrel files.
- All LLM calls via `shared/llm.ts`. All events via `shared/events.ts`. All env via `shared/config.ts`.
- Tests live next to source: `handler.test.ts`.
- Conventional commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`.

## Environment Variables

Required: `DATABASE_URL`, `REDIS_URL`, `K2_API_KEY`
Optional: `ANTHROPIC_API_KEY`, `LOB_API_KEY`, `PHAXIO_API_KEY`, `KNOT_API_KEY`, Gmail OAuth

See `.env.example` for full list.

## Legal/Security

- Synthetic data only. Never real patient data.
- Parameterized SQL only (postgresjs enforces).
- All input via zod.
- No secrets committed — validated by Biome's `noSecrets` rule.
