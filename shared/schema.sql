-- Overturn Database Schema
-- Run with: bun run db:migrate

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- ── Users ──
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT NOT NULL UNIQUE,
  full_name TEXT,
  address_line1 TEXT,
  address_line2 TEXT,
  address_city TEXT,
  address_state TEXT,
  address_zip TEXT,
  gmail_credentials JSONB,
  gmail_last_history_id TEXT,
  gmail_last_polled_at TIMESTAMPTZ,
  usps_credentials JSONB,
  knot_user_id TEXT,
  knot_last_transaction_at TIMESTAMPTZ,
  imessage_handle TEXT,
  imessage_last_message_at TIMESTAMPTZ,
  policy_doc_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Cases ──
CREATE TABLE IF NOT EXISTS cases (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN (
    'claim_denial', 'prior_auth_rejection', 'surprise_bill',
    'billing_error', 'collection', 'prescription_denial'
  )),
  status TEXT NOT NULL DEFAULT 'detected' CHECK (status IN (
    'detected', 'classified', 'researching', 'researched',
    'drafting', 'drafted', 'pending_approval', 'submitting',
    'submitted', 'awaiting_response', 'escalating', 'escalated',
    'resolved_won', 'resolved_lost', 'resolved_partial', 'cancelled'
  )),
  adverse_action_doc TEXT NOT NULL,
  source_external_id TEXT,
  classification JSONB,
  research JSONB,
  drafted_appeal_url TEXT,
  drafted_appeal_text TEXT,
  submission_method TEXT CHECK (submission_method IN (
    'certified_mail', 'fax', 'portal', 'email'
  )),
  submitted_at TIMESTAMPTZ,
  tracking_number TEXT,
  deadline TIMESTAMPTZ,
  escalation_tier TEXT NOT NULL DEFAULT 'none' CHECK (escalation_tier IN (
    'none', 'internal_appeal_level_2', 'external_review',
    'state_insurance_commissioner', 'state_attorney_general'
  )),
  resolved_at TIMESTAMPTZ,
  recovered_amount NUMERIC(12, 2),
  urgency_tier TEXT CHECK (urgency_tier IN ('routine', 'urgent', 'emergent')),
  care_continuity_score INTEGER,
  time_to_treatment_days_saved INTEGER,
  pathway_actions JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cases_user_id ON cases(user_id);
CREATE INDEX IF NOT EXISTS idx_cases_status ON cases(status);
CREATE INDEX IF NOT EXISTS idx_cases_urgency ON cases(urgency_tier) WHERE urgency_tier IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_cases_deadline ON cases(deadline) WHERE deadline IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_cases_source_external_id
  ON cases(user_id, source_external_id)
  WHERE source_external_id IS NOT NULL;

-- ── Case Events (audit log) ──
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  case_id UUID NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  agent_name TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_case_id ON events(case_id);
CREATE INDEX IF NOT EXISTS idx_events_created_at ON events(created_at);

-- ── Precedents (vector search) ──
CREATE TABLE IF NOT EXISTS precedents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  case_number TEXT NOT NULL UNIQUE,
  state TEXT NOT NULL,
  insurer TEXT NOT NULL,
  denial_reason TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('overturned', 'upheld', 'partial')),
  reasoning TEXT NOT NULL,
  full_text TEXT NOT NULL,
  source TEXT NOT NULL,
  embedding VECTOR(384), -- Xenova/all-MiniLM-L6-v2 dimension
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_precedents_insurer ON precedents(insurer);
CREATE INDEX IF NOT EXISTS idx_precedents_outcome ON precedents(outcome);
CREATE INDEX IF NOT EXISTS idx_precedents_embedding_hnsw
  ON precedents USING hnsw (embedding vector_cosine_ops);

-- ── Clinical Guidelines (vector search, parallel to precedents) ──
CREATE TABLE IF NOT EXISTS clinical_guidelines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  guideline_id TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  organization TEXT NOT NULL,
  year_published INTEGER,
  category TEXT NOT NULL,
  condition TEXT NOT NULL,
  icd10_codes TEXT[] NOT NULL DEFAULT '{}',
  cpt_codes TEXT[] NOT NULL DEFAULT '{}',
  recommendation TEXT NOT NULL,
  evidence_rating TEXT,
  key_quote TEXT NOT NULL,
  source_url TEXT NOT NULL,
  embedding VECTOR(384),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clinical_guidelines_org ON clinical_guidelines(organization);
CREATE INDEX IF NOT EXISTS idx_clinical_guidelines_category ON clinical_guidelines(category);
CREATE INDEX IF NOT EXISTS idx_clinical_guidelines_embedding_hnsw
  ON clinical_guidelines USING hnsw (embedding vector_cosine_ops);

-- ── Updated-at trigger ──
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER trg_cases_updated_at
  BEFORE UPDATE ON cases
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
