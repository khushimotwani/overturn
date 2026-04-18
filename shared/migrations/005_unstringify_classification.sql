-- Migration 005: convert stringified classification JSONB to object JSONB.
-- A handful of legacy cases got JSON.stringify()'d twice before the sql.json()
-- writer landed. Parse them in place; leave valid objects untouched.

UPDATE cases
SET classification = (classification #>> '{}')::jsonb
WHERE classification IS NOT NULL
  AND jsonb_typeof(classification) = 'string';

UPDATE cases
SET research = (research #>> '{}')::jsonb
WHERE research IS NOT NULL
  AND jsonb_typeof(research) = 'string';
