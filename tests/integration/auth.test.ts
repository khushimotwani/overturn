// Integration tests for the auth surface. Hits a live gateway on GATEWAY_URL
// (default http://localhost:3010) — run `bun scripts/dev-all.ts` in another
// shell, or point GATEWAY_URL at your deployed env.
//
// Each test provisions a disposable user and deletes it at the end so the
// suite is safe to repeat and doesn't pollute prod data.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import postgres from "postgres";

const BASE = process.env.GATEWAY_URL ?? "http://localhost:3010";
const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  throw new Error("DATABASE_URL must be set to run integration tests");
}
const sql = postgres(DATABASE_URL);

const createdUserIds: string[] = [];

function newEmail(): string {
  return `itest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@overturn.test`;
}

function cookieFrom(res: Response): string | null {
  const raw = res.headers.get("set-cookie");
  if (!raw) return null;
  return raw.split(";")[0] ?? null;
}

async function register(email: string, password = "testing-1234", displayName = "IT User") {
  const res = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password, displayName }),
  });
  const cookie = cookieFrom(res);
  const body = (await res.json()) as { user?: { id: string }; error?: unknown };
  if (body.user?.id) createdUserIds.push(body.user.id);
  return { res, cookie, body };
}

beforeAll(async () => {
  const r = await fetch(`${BASE}/health`);
  if (!r.ok) {
    throw new Error(`Gateway at ${BASE} not healthy — start dev-all.ts first`);
  }
});

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await sql`DELETE FROM users WHERE id IN ${sql(createdUserIds)}`;
  }
  await sql.end();
});

describe("register", () => {
  test("creates a user + sets session cookie", async () => {
    const { res, cookie, body } = await register(newEmail());
    expect(res.status).toBe(201);
    expect(cookie).not.toBeNull();
    expect(body.user?.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  test("rejects duplicate email (409)", async () => {
    const email = newEmail();
    await register(email);
    const { res } = await register(email);
    expect(res.status).toBe(409);
  });

  test("rejects short password (400)", async () => {
    const res = await fetch(`${BASE}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: newEmail(), password: "short" }),
    });
    expect(res.status).toBe(400);
  });
});

describe("login", () => {
  test("accepts correct credentials + issues cookie", async () => {
    const email = newEmail();
    await register(email, "testing-1234");
    const res = await fetch(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password: "testing-1234" }),
    });
    expect(res.status).toBe(200);
    expect(cookieFrom(res)).not.toBeNull();
  });

  test("rejects wrong password (401)", async () => {
    const email = newEmail();
    await register(email, "testing-1234");
    const res = await fetch(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password: "wrong-password" }),
    });
    expect(res.status).toBe(401);
  });

  test("rejects unknown email (401) without leaking existence", async () => {
    const res = await fetch(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "does-not-exist-ever@overturn.test", password: "whatever-123" }),
    });
    expect(res.status).toBe(401);
  });
});

describe("logout + /me", () => {
  test("me returns user when cookie present, null after logout", async () => {
    const { cookie } = await register(newEmail());
    expect(cookie).not.toBeNull();

    const me1 = await fetch(`${BASE}/api/auth/me`, { headers: { cookie: cookie! } });
    const b1 = (await me1.json()) as { user: unknown };
    expect(b1.user).not.toBeNull();

    const out = await fetch(`${BASE}/api/auth/logout`, {
      method: "POST",
      headers: { cookie: cookie! },
    });
    expect(out.status).toBe(200);

    const clearedCookie = cookieFrom(out) ?? cookie!;
    const me2 = await fetch(`${BASE}/api/auth/me`, { headers: { cookie: clearedCookie } });
    const b2 = (await me2.json()) as { user: unknown };
    expect(b2.user).toBeNull();
  });
});

describe("ownership", () => {
  test("user A cannot read user B's case (404)", async () => {
    // Create user B + case. Create user A. Try A → B's case.
    const b = await register(newEmail());
    const ingestRes = await fetch(`${BASE}/api/ingest`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: b.cookie! },
      body: JSON.stringify({
        rawText: "Dear Member, your claim is denied. - Anthem",
        source: "gmail",
      }),
    });
    expect(ingestRes.ok).toBe(true);
    const { caseId } = (await ingestRes.json()) as { caseId: string };

    const a = await register(newEmail());
    const stealRes = await fetch(`${BASE}/api/cases/${caseId}`, {
      headers: { cookie: a.cookie! },
    });
    expect(stealRes.status).toBe(404);
  });

  test("unauthenticated caller is 401 on protected routes", async () => {
    const res = await fetch(`${BASE}/api/cases`);
    expect(res.status).toBe(401);
  });
});

describe("password reset", () => {
  test("forgot-password always returns 200 (no email enum)", async () => {
    const r1 = await fetch(`${BASE}/api/auth/forgot-password`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "definitely-not-registered@overturn.test" }),
    });
    expect(r1.status).toBe(200);
  });

  test("reset-password rotates the password", async () => {
    const email = newEmail();
    const { body } = await register(email, "old-password-1");
    const userId = body.user!.id;

    await fetch(`${BASE}/api/auth/forgot-password`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email }),
    });

    // Grab the raw token's hash from DB. Real flow: user clicks the email link,
    // which carries the raw token — but for test determinism we pull the hash
    // and short-circuit via a fresh token we generate here the same way the
    // gateway does.
    const [row] = await sql<{ token_hash: string }[]>`
      SELECT token_hash FROM password_reset_tokens
      WHERE user_id = ${userId} AND used_at IS NULL
      ORDER BY created_at DESC LIMIT 1
    `;
    expect(row).toBeDefined();
    // We can't recover the raw token from its sha256. Instead, re-run createPasswordResetToken
    // via a direct call to the gateway: we drop the existing token and insert a known one.
    const raw = "t".repeat(64);
    const { createHash } = await import("node:crypto");
    const token_hash = createHash("sha256").update(raw).digest("hex");
    await sql`
      UPDATE password_reset_tokens SET used_at = NOW()
      WHERE user_id = ${userId} AND used_at IS NULL
    `;
    await sql`
      INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
      VALUES (${userId}, ${token_hash}, NOW() + INTERVAL '1 hour')
    `;

    const resetRes = await fetch(`${BASE}/api/auth/reset-password`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: raw, password: "brand-new-password-2" }),
    });
    expect(resetRes.status).toBe(200);

    const loginOld = await fetch(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password: "old-password-1" }),
    });
    expect(loginOld.status).toBe(401);

    const loginNew = await fetch(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password: "brand-new-password-2" }),
    });
    expect(loginNew.status).toBe(200);
  });

  test("used token cannot be replayed", async () => {
    const email = newEmail();
    const { body } = await register(email);
    const userId = body.user!.id;

    const raw = "r".repeat(64);
    const { createHash } = await import("node:crypto");
    const token_hash = createHash("sha256").update(raw).digest("hex");
    await sql`
      INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
      VALUES (${userId}, ${token_hash}, NOW() + INTERVAL '1 hour')
    `;

    const ok = await fetch(`${BASE}/api/auth/reset-password`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: raw, password: "first-new-one-1" }),
    });
    expect(ok.status).toBe(200);

    const replay = await fetch(`${BASE}/api/auth/reset-password`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: raw, password: "second-new-one-2" }),
    });
    expect(replay.status).toBe(400);
  });
});
