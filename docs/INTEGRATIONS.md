# Integrations & API Keys

How to get every API key listed in `.env.example`, what each one unlocks, and
the minimum plan / sandbox details for each.

Every integration degrades to a safe stub when its key is missing. That means
you can demo without *any* of these set — you just won't get real email, real
certified mail, real Gmail polling, etc.

## Required to run

### `DATABASE_URL` — Postgres

**Recommended:** [Neon](https://neon.tech) (free tier, instant, has pgvector).

1. Sign up → New Project → Region close to you.
2. Copy the connection string from the dashboard (includes `?sslmode=require`).
3. Paste into `.env` as `DATABASE_URL`.
4. Enable pgvector: Neon dashboard → SQL editor → `CREATE EXTENSION vector;`.
5. `bun run scripts/migrate.ts` to apply schema + migrations.

Local alternative: `docker compose up postgres pgvector` (see `docker-compose.yml`).

### `REDIS_URL` — Redis

**Recommended:** [Upstash](https://upstash.com) (free tier, serverless, TLS).

1. Sign up → Create Database → Region close to you.
2. Copy the `redis://` URL from the dashboard (use the TLS variant in prod).
3. Paste into `.env` as `REDIS_URL`.

Local alternative: `docker compose up redis`.

## Production must-set

### `AUTH_SECRET` — JWT signing key

```bash
openssl rand -hex 32
```

- 32+ chars.
- Never reuse across environments.
- Rotating this key invalidates every active session (forces re-login).

The dev default is shared across the repo — in prod this means anyone with the
repo can forge your session cookies. **Set this before you ship.**

### `APP_BASE_URL`

The public URL users see (e.g. `https://overturn.yourdomain.com`). Used to
build reset-password links in emails. Default `http://localhost:3000` only
works for local dev.

### Cookie security

When `NODE_ENV=production`, the session cookie auto-flips to `secure: true`.
Terminate TLS in front of the gateway or the cookie won't be sent by browsers.

## LLMs

### `ANTHROPIC_API_KEY` — Claude (backup LLM + vision OCR)

1. Go to [console.anthropic.com](https://console.anthropic.com) → sign in.
2. Settings → API Keys → Create Key.
3. Paste into `.env`.

Used for: classification, research, drafting (until K2 lands), and USPS
Informed Delivery image OCR (`claude-haiku-4-5-20251001` vision).

### `K2_API_KEY` — K2 Think V2 (primary LLM)

MBZUAI allocates these. If you don't have one, Claude handles every LLM call
as the backup path — zero code change needed when you get the key.

1. Request access at [mbzuai.ae/k2](https://mbzuai.ae/) / MBZUAI partner channel.
2. Paste into `.env` as `K2_API_KEY`.
3. Optionally override `K2_API_URL` (defaults to the MBZUAI public endpoint).

## Email (Resend)

### `RESEND_API_KEY` + `RESEND_FROM`

1. Go to [resend.com](https://resend.com) → sign up.
2. Add Domain → enter yours (e.g. `overturn.yourdomain.com`).
3. Resend shows you 3 DNS records (SPF, DKIM, DMARC-hint). Add them at your
   registrar. Verify ≈5 min later.
4. API Keys → Create API Key → "Sending access" scope → copy into `.env`.
5. Set `RESEND_FROM=Overturn <notifications@your-verified-domain>`.

Free tier: 3,000 emails/month, 100/day. Enough for a hackathon + early users.

If `RESEND_API_KEY` is missing, we log the would-be email and return `ok: true`
so flows don't break. Check the gateway log to confirm intended recipients.

## Certified mail (Lob)

### `LOB_API_KEY` + `LOB_ENV`

1. Go to [lob.com](https://lob.com) → sign up.
2. Dashboard → API Keys. Lob gives you two keys:
   - **Test** (`test_...`): no real mail sent, letters appear in dashboard.
   - **Live** (`live_...`): real certified mail, costs ≈$8–12/letter.
3. Paste the **test** key first. Set `LOB_ENV=test`.
4. When you're ready to send real mail: swap to the live key + `LOB_ENV=live`.

The submitter agent calls `POST /v1/letters` with `extra_service: certified`.
Tracking numbers come back as USPS IMpb — visible in Lob dashboard.

Without a key, submissions return `MOCK-<timestamp>-CERT` as a stub.

Lob verification: for production you may need address verification turned on
(Settings → Address Verification) to avoid undeliverable mail.

## Fax (Phaxio / now Sinch Fax)

### `PHAXIO_API_KEY` + `PHAXIO_API_SECRET`

1. Go to [phaxio.com](https://www.phaxio.com) (or Sinch Fax).
2. Sign up → API Settings → copy API Key + API Secret.
3. Paste both into `.env`.

Pricing: ~$0.07/page. No monthly minimum on the starter plan.

Without keys, fax submissions return `MOCK-FAX-<timestamp>`.

Some insurer fax numbers aren't populated in `shared/insurer-addresses.ts` —
fax attempts for those throw a clear error asking you to use certified_mail.

## Gmail OAuth (denial email watcher)

### `GMAIL_CLIENT_ID` + `GMAIL_CLIENT_SECRET` + `GMAIL_REDIRECT_URI`

1. [Google Cloud Console](https://console.cloud.google.com) → create a project
   (or reuse one).
2. APIs & Services → Library → enable **Gmail API**.
3. APIs & Services → OAuth consent screen:
   - User type: External.
   - Scopes: `https://www.googleapis.com/auth/gmail.readonly`.
   - Test users: add your own email.
4. APIs & Services → Credentials → Create Credentials → OAuth Client ID:
   - Application type: **Web application**.
   - Authorized redirect URI: `http://localhost:3010/auth/gmail/callback`
     (add your public callback URL too for prod).
5. Copy Client ID + Secret → paste into `.env`.
6. Keep `GMAIL_REDIRECT_URI=http://localhost:3010/auth/gmail/callback` for
   local. Update for prod.

How users connect: Settings page → "Connect Gmail" button → they auth on
Google → callback stores refresh token on their `users` row. Watcher poll
(`/api/watchers/gmail`) scans insurer-domain senders for denial keywords.

## Transaction data (Knot)

### `KNOT_API_KEY` + `KNOT_ENV`

1. Go to [knotapi.com](https://knotapi.com) → request developer access.
2. Dashboard → API Keys → sandbox key first (`KNOT_ENV=sandbox`).
3. Paste into `.env`.

Used for: detecting surprise medical bills in users' transaction feeds.
Without a key, `api.knotPreview()` returns mock data from the handler's
sample payload (see `shared/knot.ts`).

Production: switch `KNOT_ENV=production` + paste live key.

## Browser automation (OpenClaw)

### `OPENCLAW_GATEWAY_URL`

Needed only if you want portal-submission flows (submitter agent clicks through
insurer portals) instead of certified mail or fax.

```bash
bun add -g openclaw@latest
openclaw onboard --non-interactive --accept-risk --install-daemon
```

The daemon listens on `ws://127.0.0.1:18789` by default. Keep the default
`OPENCLAW_GATEWAY_URL` unless you moved it.

Without OpenClaw, portal submissions fall through to a mock confirmation.

## iMessage ingest (via OpenClaw)

Users can forward any denial text, screenshot, or forwarded insurer email to
an Overturn iMessage handle. The watcher pulls messages off iMessage through
OpenClaw and ingests them as cases automatically.

Two modes are supported:

**1. Webhook mode** (always works, no daemon needed for the call itself):
`POST /api/ingest/imessage` with `{ messageId, from, text, date? }` — the
gateway validates, dedups by `messageId`, and runs the normal ingest path.
Use this when your iMessage bridge can HTTP-post directly (Shortcuts, a Mac
daemon, etc.).

**2. Live poll mode** (requires openclaw on a macOS host):

```bash
# One-time macOS host setup.
bun add -g openclaw@latest
openclaw onboard --non-interactive --accept-risk --install-daemon
openclaw channels login --channel imessage
```

Users then set their iMessage handle (phone in E.164 or `@icloud.com`) in
Settings → iMessage forwarding. The watcher's `POST /api/watchers/imessage/poll`
route calls `openclaw message read --channel imessage` and ingests any new
messages matching insurer denial keywords. Handle routing is per-user, so one
openclaw install can serve an entire team.

No key required — iMessage uses the Apple host's own account. If the daemon
is down or the channel isn't logged in, the poll returns `processed: 0`
gracefully.

## Summary

| Var | Required? | What dies without it |
|---|---|---|
| `DATABASE_URL` | yes | everything |
| `REDIS_URL` | yes | inter-agent events |
| `AUTH_SECRET` | prod only | real auth security (dev fallback works) |
| `APP_BASE_URL` | prod only | reset-password email links |
| `ANTHROPIC_API_KEY` | functionally yes | LLM + OCR (Claude backup) |
| `K2_API_KEY` | no | just uses Claude backup |
| `RESEND_API_KEY` | no | emails become log-stubs |
| `LOB_API_KEY` | no | certified mail returns mock tracking |
| `PHAXIO_API_KEY/SECRET` | no | fax returns mock confirmation |
| `GMAIL_CLIENT_ID/SECRET` | no | Gmail watcher can't auto-poll |
| `KNOT_API_KEY` | no | transaction watcher uses sample data |
| `OPENCLAW_GATEWAY_URL` | no | portal submission uses mock + iMessage live poll returns 0 |
