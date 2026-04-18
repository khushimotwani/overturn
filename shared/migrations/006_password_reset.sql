-- Migration 006: password reset tokens.
-- token_hash stores sha256(raw) — raw is never stored. Reset flow:
--   1. POST /api/auth/forgot-password (email) → row inserted, email sent with raw token
--   2. POST /api/auth/reset-password  (raw, newPassword) → row looked up by token_hash,
--      expires_at checked, used_at stamped, password rotated.

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS password_reset_tokens_user_id_idx
  ON password_reset_tokens (user_id);
CREATE INDEX IF NOT EXISTS password_reset_tokens_expires_at_idx
  ON password_reset_tokens (expires_at);
