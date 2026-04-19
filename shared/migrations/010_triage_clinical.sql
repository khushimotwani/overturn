-- Migration 010: Triage agent + clinical guideline retrieval
-- Adds care_continuity_score column on cases + clinical_guidelines vector table.

-- Care Continuity Score: composite metric. 0-100. Higher = better continuity.
ALTER TABLE cases
  ADD COLUMN IF NOT EXISTS care_continuity_score INTEGER,
  ADD COLUMN IF NOT EXISTS time_to_treatment_days_saved INTEGER,
  ADD COLUMN IF NOT EXISTS pathway_actions JSONB;

-- Urgency tier is embedded in classification JSON, but we index a materialized
-- column so the dashboard can sort "emergent first" without scanning JSONB.
ALTER TABLE cases
  ADD COLUMN IF NOT EXISTS urgency_tier TEXT
    CHECK (urgency_tier IN ('routine', 'urgent', 'emergent'));

CREATE INDEX IF NOT EXISTS idx_cases_urgency ON cases(urgency_tier)
  WHERE urgency_tier IS NOT NULL;

-- Clinical guidelines vector store (parallel to precedents).
CREATE TABLE IF NOT EXISTS clinical_guidelines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  guideline_id TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  organization TEXT NOT NULL, -- ACR / AAN / NCCN / USPSTF / ADA / APA
  year_published INTEGER,
  category TEXT NOT NULL,     -- imaging / neurology / oncology / mental_health / endocrinology / preventive / pulmonology / cardiology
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
