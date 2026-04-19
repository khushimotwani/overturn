-- Track Knot Link merchant connections per user. After a successful
-- Knot Link session, the frontend posts { merchantId } here so the
-- watcher knows which merchants to sync transactions for.
CREATE TABLE IF NOT EXISTS knot_linked_merchants (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  merchant_id INTEGER NOT NULL,
  merchant_name TEXT,
  linked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_synced_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, merchant_id)
);

CREATE INDEX IF NOT EXISTS idx_knot_merchants_user ON knot_linked_merchants(user_id);
