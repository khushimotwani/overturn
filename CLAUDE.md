# Overturn — Claude Code Rules

## Project Overview

Overturn is an autonomous agent swarm that fights adverse healthcare actions (claim denials, prior auth rejections, surprise bills, billing errors) end-to-end. Six specialized agents: Watcher, Classifier, Researcher, Drafter, Submitter, Escalator.

**Stack:** TypeScript, Bun, Postgres (Neon), Redis (Upstash), pgvector, Docker/Dedalus Containers.

## Architecture Rules

### Agent Structure
- Each agent lives in `agents/<name>/` with its own `index.ts`, `handler.ts`, and `types.ts`.
- Agents communicate via Redis pub/sub events defined in `shared/events.ts`.
- All agents import shared types from `shared/types.ts` — never duplicate type definitions.
- Each agent is a standalone Bun server that exposes a health endpoint on its assigned port.

### Agent Ports
| Agent      | Port |
|------------|------|
| Watcher    | 3001 |
| Classifier | 3002 |
| Researcher | 3003 |
| Drafter    | 3004 |
| Submitter  | 3005 |
| Escalator  | 3006 |
| Frontend   | 3000 |
| API Gateway| 3010 |

### Shared Code
- `shared/db.ts` — single Postgres client using `postgres` (postgresjs).
- `shared/redis.ts` — single Redis client using `ioredis`.
- `shared/events.ts` — typed event emitters and listeners. All inter-agent communication goes through here.
- `shared/types.ts` — all shared TypeScript types/interfaces/enums.
- `shared/prompts/` — LLM prompt templates as `.ts` files exporting template literal functions.
- `shared/logger.ts` — structured JSON logger (use `console.log` with structured objects, no external logging lib).
- `shared/config.ts` — environment variable validation and typed config object using zod.

### Database
- Schema lives in `shared/schema.sql` — always keep this as the source of truth.
- Migrations are raw SQL files in `shared/migrations/` numbered sequentially: `001_initial.sql`, `002_add_xyz.sql`.
- Use `postgres` (postgresjs) — NOT pg, NOT knex, NOT prisma, NOT drizzle. Keep it simple.
- pgvector extension for embeddings in the precedents table.

### Code Style
- **No classes.** Use plain functions and objects. The only exception is extending Error.
- **No `any`.** Use `unknown` and narrow with type guards.
- **No default exports.** Always use named exports.
- **No barrel files** (`index.ts` that re-exports). Import directly from the source file.
- **No comments explaining what code does.** Only comment *why* when non-obvious.
- Use `const` by default. Use `let` only when reassignment is necessary.
- Prefer `interface` over `type` for object shapes. Use `type` for unions and intersections.
- Use template literals over string concatenation.
- Error messages must be actionable: say what went wrong AND what to do about it.

### Dependencies — Keep It Minimal
- `postgres` (postgresjs) for DB
- `ioredis` for Redis
- `zod` for validation
- `hono` for HTTP servers (lightweight, Bun-native)
- `@anthropic-ai/sdk` for Claude API (backup LLM)
- `@lobco/api` or raw fetch for Lob API
- NO express, NO fastify, NO axios (use native fetch), NO lodash, NO moment/dayjs (use Intl + Date).

### LLM Integration
- Primary: K2 Think V2 via REST API.
- Backup: Claude Sonnet 4.6 via `@anthropic-ai/sdk`.
- All LLM calls go through `shared/llm.ts` which abstracts the provider.
- Prompts are in `shared/prompts/<agent>.ts` — never inline prompts in handler code.
- Always pass structured output schemas (JSON mode) to LLMs where possible.

### Testing
- Use `bun:test` — no jest, no vitest.
- Test files live next to source: `handler.test.ts` next to `handler.ts`.
- Integration tests in `tests/integration/`.
- Seed data for tests in `tests/fixtures/`.

### Docker
- One Dockerfile per agent in `docker/Dockerfile.<agent>`.
- Base image: `oven/bun:1` (official Bun Docker image).
- All Dockerfiles follow the same pattern: copy shared + agent code, install deps, run.
- `docker-compose.yml` at root for local development.

### Environment Variables
- All env vars documented in `.env.example` with descriptions.
- Validated at startup via `shared/config.ts` using zod — fail fast with clear messages.
- Never use `process.env` directly in agent code — always go through the config object.

### Git & Commits
- Conventional commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`.
- One logical change per commit.
- Branch naming: `feat/<thing>`, `fix/<thing>`.

### Security
- No secrets in code. Ever.
- Synthetic/redacted data only for demos. Never use real patient data.
- All user input validated with zod before processing.
- SQL queries use parameterized queries only (postgresjs handles this by default).

## MCP Tools: code-review-graph

**IMPORTANT: This project has a knowledge graph. ALWAYS use the code-review-graph MCP tools BEFORE using Grep/Glob/Read to explore the codebase.**

| Tool | Use when |
|------|----------|
| `detect_changes` | Reviewing code changes |
| `get_review_context` | Need source snippets for review |
| `get_impact_radius` | Understanding blast radius of a change |
| `query_graph` | Tracing callers, callees, imports, tests |
| `semantic_search_nodes` | Finding functions/classes by name |
| `get_architecture_overview` | Understanding high-level structure |
