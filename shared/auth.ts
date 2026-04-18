import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Context, MiddlewareHandler } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { z } from "zod";
import { config } from "./config";
import { sql } from "./db";

const RESET_TOKEN_TTL_MINUTES = 60;

const SESSION_DAYS = 30;

export interface SessionUser {
  id: string;
  email: string;
  displayName: string | null;
  onboardingComplete: boolean;
}

export const RegisterSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8).max(200),
  displayName: z.string().trim().min(1).max(120).optional(),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(200),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export async function hashPassword(pw: string): Promise<string> {
  return await Bun.password.hash(pw, { algorithm: "argon2id" });
}

export async function verifyPassword(pw: string, hash: string): Promise<boolean> {
  try {
    return await Bun.password.verify(pw, hash);
  } catch {
    return false;
  }
}

function b64url(buf: Buffer | string): string {
  const b = typeof buf === "string" ? Buffer.from(buf) : buf;
  return b.toString("base64").replace(/=+$/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function b64urlDecode(s: string): Buffer {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64");
}

interface TokenPayload {
  sub: string;
  iat: number;
  exp: number;
}

export function signToken(userId: string): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    sub: userId,
    iat: now,
    exp: now + SESSION_DAYS * 24 * 60 * 60,
  };
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(JSON.stringify(payload));
  const sig = b64url(
    createHmac("sha256", config.AUTH_SECRET).update(`${header}.${body}`).digest(),
  );
  return `${header}.${body}.${sig}`;
}

export function verifyToken(token: string): TokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts as [string, string, string];
  const expected = b64url(
    createHmac("sha256", config.AUTH_SECRET).update(`${header}.${body}`).digest(),
  );
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(b64urlDecode(body).toString("utf8")) as TokenPayload;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function issueSession(c: Context, userId: string): string {
  const token = signToken(userId);
  setCookie(c, config.AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "Lax",
    secure: config.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  return token;
}

export function clearSession(c: Context): void {
  deleteCookie(c, config.AUTH_COOKIE_NAME, { path: "/" });
}

export async function loadSessionUser(c: Context): Promise<SessionUser | null> {
  const token = getCookie(c, config.AUTH_COOKIE_NAME);
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;
  const [row] = await sql`
    SELECT id, email, display_name, onboarding_complete
    FROM users WHERE id = ${payload.sub}
  `;
  if (!row) return null;
  return {
    id: row.id as string,
    email: row.email as string,
    displayName: (row.display_name as string | null) ?? null,
    onboardingComplete: Boolean(row.onboarding_complete),
  };
}

export const requireUser: MiddlewareHandler = async (c, next) => {
  const user = await loadSessionUser(c);
  if (!user) return c.json({ error: "unauthorized" }, 401);
  c.set("user", user);
  return next();
};

export function getUser(c: Context): SessionUser {
  const u = c.get("user") as SessionUser | undefined;
  if (!u) throw new Error("getUser called without requireUser middleware");
  return u;
}

// ── Password reset tokens ──

export const ForgotPasswordSchema = z.object({
  email: z.string().email().max(254),
});
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>;

export const ResetPasswordSchema = z.object({
  token: z.string().min(32).max(128),
  password: z.string().min(8).max(200),
});
export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;

function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export async function createPasswordResetToken(
  userId: string,
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("hex");
  const token_hash = hashToken(token);
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60_000);
  await sql`
    INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
    VALUES (${userId}, ${token_hash}, ${expiresAt.toISOString()}::timestamptz)
  `;
  return { token, expiresAt };
}

export async function consumePasswordResetToken(
  rawToken: string,
): Promise<{ userId: string } | null> {
  const token_hash = hashToken(rawToken);
  const [row] = await sql`
    UPDATE password_reset_tokens
    SET used_at = NOW()
    WHERE token_hash = ${token_hash}
      AND used_at IS NULL
      AND expires_at > NOW()
    RETURNING user_id
  `;
  if (!row) return null;
  return { userId: row.user_id as string };
}
