-- Migration 004: add auth fields to users

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS password_hash TEXT,
  ADD COLUMN IF NOT EXISTS display_name TEXT,
  ADD COLUMN IF NOT EXISTS onboarding_complete BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS notification_prefs JSONB NOT NULL DEFAULT '{"email":true,"approvals":true,"escalations":true}'::jsonb,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS policy_doc_text TEXT,
  ADD COLUMN IF NOT EXISTS policy_doc_filename TEXT;

CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users ((lower(email)));
