-- Switch precedent embedding column from VECTOR(3072) (OpenAI text-embedding-3-large)
-- to VECTOR(384) for local Xenova/all-MiniLM-L6-v2 model.
-- Rationale: no API key required, portable for hackathon demo machine migration.

ALTER TABLE precedents DROP COLUMN IF EXISTS embedding;
ALTER TABLE precedents ADD COLUMN embedding VECTOR(384);

CREATE INDEX IF NOT EXISTS idx_precedents_embedding_hnsw
  ON precedents USING hnsw (embedding vector_cosine_ops);
