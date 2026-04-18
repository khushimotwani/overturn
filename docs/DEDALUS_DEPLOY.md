# Deploying Overturn on Dedalus Containers

Overturn is a swarm of 6 Bun agents + a Hono API gateway + a Next.js web app,
backed by Postgres (with pgvector) and Redis. Everything ships from
`docker-compose.yml` at the repo root, so any Dedalus-compatible container
platform runs it without code changes.

This doc is written so you can go from `git clone` to a public URL in ~15
minutes.

## What gets deployed

| Service     | Image (built from)           | Port  | Purpose                                       |
|-------------|------------------------------|-------|-----------------------------------------------|
| postgres    | `pgvector/pgvector:pg17`     | 5432  | Primary data store, pgvector for precedents   |
| redis       | `redis:7-alpine`             | 6379  | Inter-agent pub/sub                           |
| gateway     | `docker/Dockerfile.agent`    | 3010  | Hono API, session auth, ingest, routes        |
| watcher     | `docker/Dockerfile.agent`    | 3001  | Gmail poll, USPS scan, Knot surprise-bills    |
| classifier  | `docker/Dockerfile.agent`    | 3002  | LLM classification + policy clause match      |
| researcher  | `docker/Dockerfile.agent`    | 3003  | Precedent vector search + trial matching      |
| drafter     | `docker/Dockerfile.agent`    | 3004  | Appeal letter generation                      |
| submitter   | `docker/Dockerfile.agent`    | 3005  | Lob certified mail / Phaxio fax / OpenClaw    |
| escalator   | `docker/Dockerfile.agent`    | 3006  | Deadline tracking, external review escalation |
| web         | `docker/Dockerfile.web`      | 3000  | Next.js 15 UI (standalone output)             |

One Dockerfile (`docker/Dockerfile.agent`) serves every agent, parameterised by
`AGENT_NAME` + `PORT` build args. This keeps the image set small and means
Dedalus's layer cache hits hard on rebuilds.

## Prerequisites

- Dedalus project created (grab the project ID from the dashboard).
- Dedalus CLI installed + logged in (`dedalus login`).
- A `.env` file ready to upload as Dedalus secrets. See `docs/INTEGRATIONS.md`
  for every key and what it unlocks. Minimum to boot: `DATABASE_URL`,
  `REDIS_URL`, `AUTH_SECRET`, `ANTHROPIC_API_KEY`.

Generate `AUTH_SECRET` fresh for every environment:

```bash
openssl rand -hex 32
```

## One-shot deploy

```bash
# 1. Sanity check locally (optional, takes ~3 min cold).
docker compose build
docker compose up -d
curl -s http://localhost:3010/health | jq
docker compose down

# 2. Ship to Dedalus.
dedalus deploy --compose docker-compose.yml --env-file .env
```

That's it. Dedalus reads `docker-compose.yml`, builds each service from its
Dockerfile, wires the internal network so `redis` and `postgres` resolve by
name, and assigns a public URL to any port mapped on the host side.

## Managed Postgres + Redis (recommended for real deployments)

For anything beyond a demo, **don't** run `postgres` and `redis` inside the
compose stack. Point the agents at managed services so you don't lose data
when a container restarts.

1. Provision a Postgres instance on **Neon** (free tier, includes pgvector).
   Run `CREATE EXTENSION vector;` in the SQL editor.
2. Provision a Redis instance on **Upstash** (free tier, serverless, TLS).
3. In Dedalus, set env vars:
   - `DATABASE_URL=postgres://user:pw@ep-xxx.neon.tech/overturn?sslmode=require`
   - `REDIS_URL=rediss://default:xxx@xxx.upstash.io:6379`
4. Remove the `postgres` and `redis` services from `docker-compose.yml` before
   deploying, OR ignore them — agents will just talk to the managed hosts once
   `DATABASE_URL` and `REDIS_URL` point there.
5. Apply the schema to your managed Postgres:

```bash
DATABASE_URL='...' bun run scripts/migrate.ts
```

## Routing & public URLs

Dedalus exposes container ports via its edge. The two services that need to
be public are:

- `web` (port 3000): the Next.js UI users see.
- `gateway` (port 3010): the API the UI talks to.

Everything else (agents) can stay internal — they only communicate via the
Docker network.

Put `web` behind your custom domain (e.g. `overturn.yourdomain.com`) and
`gateway` behind an API subdomain (e.g. `api.overturn.yourdomain.com`). In the
web image, set `GATEWAY_URL=https://api.overturn.yourdomain.com` at runtime
so `next.config.js` rewrites hit the public gateway, not `http://gateway:3010`
(which only resolves inside Dedalus's network).

TLS: terminate at the Dedalus edge. The session cookie auto-flips
`secure: true` when `NODE_ENV=production`, so browsers will drop it on plain
HTTP.

## Secrets management

Everything in `.env.example` is a secret — never bake any of these into the
image. Dedalus's env/secret UI is the right place for them:

```
DATABASE_URL
REDIS_URL
AUTH_SECRET
APP_BASE_URL
ANTHROPIC_API_KEY
K2_API_KEY
RESEND_API_KEY
RESEND_FROM
LOB_API_KEY
LOB_ENV
PHAXIO_API_KEY
PHAXIO_API_SECRET
GMAIL_CLIENT_ID
GMAIL_CLIENT_SECRET
GMAIL_REDIRECT_URI
KNOT_API_KEY
KNOT_ENV
OPENCLAW_GATEWAY_URL
```

Dedalus injects these at runtime via `env_file: .env` + `environment:` in
compose. The gateway validates them at boot in `shared/config.ts` (zod) and
crashes fast on anything obviously misconfigured.

## Scaling notes

- **Stateless agents**: `watcher`, `classifier`, `researcher`, `drafter`,
  `submitter`, `escalator` are all stateless. Set `replicas: N` in compose
  or Dedalus's service settings to horizontally scale any of them. Redis
  pub/sub + Postgres row-level work-claiming keep work from double-firing.
- **Gateway**: also stateless but sticky sessions are a nice-to-have because
  it holds the Postgres pool + Redis subscriber per-instance. At demo scale,
  one replica is fine.
- **Web**: Next.js 15 standalone output. Cheap to scale horizontally.

## Health & logs

Every agent exposes `GET /health` returning JSON with `db` / `redis` status.
Compose + Dedalus both respect the `HEALTHCHECK` line in
`docker/Dockerfile.agent` so unhealthy containers auto-restart.

Structured JSON logs go to stdout (Bun default) — Dedalus's log viewer
ingests them as-is.

## Rolling out a change

```bash
git push origin main
dedalus deploy --compose docker-compose.yml
```

Each service rebuilds only if files it COPYs changed (shared vs. per-agent).
The `shared/` directory is a superset copied by every agent image, so edits
there invalidate all agent layers. Agent-local edits only invalidate one.

## Known gotchas

- **`.DS_Store` breaks BuildKit on macOS.** The repo includes a `.dockerignore`
  so this never ships to the build context. If you fork and remove it, expect
  cryptic tar errors on `docker compose build`.
- **pgvector extension**: managed Postgres sometimes doesn't enable it by
  default. Run `CREATE EXTENSION IF NOT EXISTS vector;` once per DB.
- **Gmail OAuth redirect URI**: must be added to the Google Cloud console
  exactly as `GMAIL_REDIRECT_URI` in Dedalus. Trailing slashes matter.
- **Cookie domain**: if `web` and `gateway` are on different subdomains,
  the session cookie needs `Domain=.yourdomain.com`. Wire this in
  `shared/auth.ts` (`sessionCookieOptions`) if you split subdomains.
