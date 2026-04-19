# Overturn — Handoff & Redeploy Instructions

Written for another Claude (or human) picking this repo up on a fresh Mac or cloud VM. Goal: reach a working demo within ~15 minutes of clone.

## What Overturn is

Autonomous agent swarm that fights adverse healthcare actions (denials, prior-auth rejections, surprise bills). Seven agents + gateway + Next.js frontend. Stack: TypeScript, Bun, Postgres + pgvector, Redis, Docker Compose.

Pitch: *"Every patient deserves a lawyer AND a doctor in their corner."* Healthcare + legaltech 50/50.

## Agent map

| Agent         | Port | Role                                                     |
|---------------|------|----------------------------------------------------------|
| Watcher       | 3001 | Gmail/iMessage/USPS/Knot ingest → detects denials        |
| Classifier    | 3002 | Triage: urgency tier + ICD/CPT + harm of delay           |
| Researcher    | 3003 | Dual retrieval: legal precedents + clinical guidelines   |
| Drafter       | 3004 | 3-section appeal: CLINICAL / LEGAL / POLICY              |
| Submitter     | 3005 | Lob certified mail, Sinch fax, email, portal             |
| Escalator     | 3006 | External review / state commissioner escalation          |
| Care Pathway  | 3007 | Emergent routing: insulin fill / chemo PAP / 988 / DME   |
| Gateway       | 3010 | API, auth, Redis pub/sub bridge to frontend              |
| Web           | 3000 | Next.js 15 dashboard + landing page                      |

## Prerequisites on the target machine

1. **Docker Desktop** running (Apple Silicon or Intel).
2. **Bun** ≥ 1.3 (`curl -fsSL https://bun.sh/install | bash`).
3. **Postgres client v17** for pg_dump/pg_restore if using the DB dump. `brew install postgresql@17`.
4. **~6 GB free disk** for Docker images + Xenova embedding model cache.

## Handoff bundle

The prior environment should ship you three files out-of-band (AirDrop, scp, 1Password, whatever — NOT in git):

```
overturn_handoff/
├── .env              # all API keys, DB creds, secrets
└── db_dump.sql       # full Postgres dump (includes 120 precedents + 30 clinical guidelines with embeddings)
```

Put `.env` at repo root. Keep `db_dump.sql` somewhere accessible.

## Bootstrap

```bash
git clone git@github.com:khushimotwani/overturn.git
cd overturn

# 1. Place the .env from the handoff bundle at repo root.
cp /path/to/handoff/.env .env

# 2. Install deps for host-side scripts (seeders, migrator).
bun install

# 3. Bring up the stack. First build takes ~5-8 min.
docker compose up -d --build

# 4. Wait for postgres + redis healthy, then load the DB dump.
sleep 10
docker cp /path/to/handoff/db_dump.sql overturn-postgres-1:/tmp/db_dump.sql
docker exec overturn-postgres-1 psql -U overturn -d overturn -f /tmp/db_dump.sql

# 5. Verify.
docker exec overturn-postgres-1 psql -U overturn -d overturn -c \
  "SELECT (SELECT COUNT(*) FROM precedents) AS prec, (SELECT COUNT(*) FROM clinical_guidelines) AS guide;"
# Expect: prec=120, guide=30
```

Open `http://localhost:3000`. Sign in (or register). Dashboard should load.

## If the handoff bundle is missing / stale

Rebuild the knowledge base from source (slower — embeds all 150 rows locally via Xenova MiniLM, ~2 min):

```bash
bun run scripts/migrate.ts        # applies shared/migrations/*.sql + schema.sql
bun run seed:precedents           # 120 records, 7 states (CA/MA/MD/NJ/NY/PA/TX)
bun run seed:clinical             # 30 ACR/AAN/NCCN/USPSTF/ADA/APA/GOLD/AASM/ACC guidelines
```

**Caveat:** `DATABASE_URL` in `.env` must point at the DB the *agents* use. If Docker is binding port 5432 inside the compose network only, run the seeders *inside* the network:

```bash
docker run --rm --network overturn_default \
  -v "$PWD":/app -w /app \
  -e DATABASE_URL=postgres://overturn:overturn_dev@postgres:5432/overturn \
  oven/bun:1 bash -c "bun install && bun run seed:precedents && bun run seed:clinical"
```

Known gotcha on the prior Mac: a native Homebrew Postgres was also listening on `:5432`, which intercepted `localhost:5432` connections. The `docker exec overturn-postgres-1 psql ...` path is the source of truth — if that shows 120 precedents and 30 guidelines, the agents can see them.

## Demo data

Two denial letters for the live demo:

- `crisis_resources/demo_denials/maria_mri_denial.txt` — Anthem lumbar MRI denial → **urgent**, opioid-exposure harm narrative
- `crisis_resources/demo_denials/jamal_insulin_denial.txt` — Anthem insulin refill refusal → **emergent**, DKA-risk harm narrative, triggers NJ 30-day emergency fill law + Lilly PAP

To drive a demo:

1. Login at `http://localhost:3000`.
2. Open the dashboard.
3. Paste one of the two letters into **IngestPanel** (source = `gmail`).
4. Watch pipeline in the right rail: Watcher → Classifier (triage) → Researcher (dual retrieval) → Care Pathway (for emergent/urgent) → Drafter → Pending Approval.
5. Approve → Lob fires certified mail (test key — no real spend).

Jamal's case should light up the red **EmergentAlertBanner** at the top of the dashboard and fill the Care Continuity card in the hero.

## Cloud deploy notes

For a real cloud deploy, swap these in `.env`:

- `DATABASE_URL` → managed Postgres with pgvector (Neon, Supabase, RDS with extension enabled).
- `REDIS_URL` → Upstash or ElastiCache.
- `GATEWAY_URL` → public domain behind TLS. The web container reads this at **build time** (baked into Next.js rewrites), so rebuild after changing.
- `PUBLIC_BASE_URL` → public URL of the web frontend (used in magic-link emails, tracking redirects).

Fly.io or Railway work well for Bun + Docker Compose. Each `agents/*/` ships its own `docker/Dockerfile.<agent>` and runs independently. Minimum viable cloud stack: gateway + web + classifier + researcher + drafter + care_pathway + submitter. Escalator + watcher are nice-to-have for the demo loop.

Health endpoints: `GET /health` on every agent, `GET /health` on gateway returns `{ services: { db, redis } }`.

## Secrets inventory (what's in .env)

See `.env.example` for the full schema. Non-optional for a working demo:

- `ANTHROPIC_API_KEY` — Claude backup LLM
- `K2_API_KEY` — primary LLM (K2 Think V2)
- `DATABASE_URL` + `REDIS_URL`
- `LOB_API_KEY` — certified mail (test keys start `test_`)
- `SINCH_FAX_*` — fax provider
- `GMAIL_*` — OAuth for Watcher ingest
- `KNOT_CLIENT_ID` + `KNOT_SECRET` — surprise-bill ingest
- `SPECTRUM_*` — iMessage gRPC (Photon)
- `RESEND_API_KEY` + `RESEND_OWNER_EMAIL` — transactional email

Everything else is optional / has safe defaults.

## Commit convention

`khushimotwani` as author, `Lebyy` as co-author. Conventional commits. No Claude trailer.

```
feat(scope): short summary

Co-Authored-By: Lebyy <Lebyy@users.noreply.github.com>
```

## Known state at handoff

- 120 precedents loaded, all with 384-dim Xenova embeddings. 18 CA IMR records.
- 30 clinical guidelines: ACR (7), NCCN (5), ADA (4), AAN (4), USPSTF (4), APA (3), AASM/GOLD/ACC (1 each).
- All 9 Docker services healthy.
- Typecheck clean (`bunx tsc --noEmit`).
- Last commit on `main` at handoff: see `git log -1`.

## Honesty disclaimer for judges

The precedent records are **modeled after** the CA DMHC IMR public dataset — synthetic-but-realistic records generated by `scripts/generate-precedents.ts`, paraphrased from published decision patterns. Schema and reasoning structure match the real DMHC export. The bulk loader for the raw DMHC CSV is scaffolded but we ran the synthetic generator for the demo because it's deterministic and embedding-ready at hackathon scale.

Clinical guidelines are real: titles, organizations, key quotes, and source URLs all point at actual ACR/AAN/NCCN/USPSTF/ADA/APA/GOLD/AASM/ACC publications.

If asked directly: "modeled after CA DMHC IMR structure," not "pulled from DMHC CSV."
