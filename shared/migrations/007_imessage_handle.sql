-- 007_imessage_handle.sql
-- Adds iMessage ingest columns to users. Users register a phone number or
-- email address that iMessage routes to the openclaw daemon; the watcher
-- pulls unread messages matching insurer keywords and ingests them as cases.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS imessage_handle TEXT,
  ADD COLUMN IF NOT EXISTS imessage_last_message_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS users_imessage_handle_idx
  ON users (imessage_handle)
  WHERE imessage_handle IS NOT NULL;
