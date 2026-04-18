-- Track watcher poll state per user so we don't re-ingest the same messages.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS gmail_last_history_id TEXT,
  ADD COLUMN IF NOT EXISTS gmail_last_polled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS knot_last_transaction_at TIMESTAMPTZ;

-- Dedupe key so re-polling the same Gmail thread doesn't duplicate cases.
ALTER TABLE cases
  ADD COLUMN IF NOT EXISTS source_external_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_cases_source_external_id
  ON cases(user_id, source_external_id)
  WHERE source_external_id IS NOT NULL;
