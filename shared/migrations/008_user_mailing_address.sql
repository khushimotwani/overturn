-- Add user mailing address so submitter can populate the Lob "from" block
-- with the real patient address instead of the hardcoded demo address.

ALTER TABLE users ADD COLUMN IF NOT EXISTS full_name TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS address_line1 TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS address_line2 TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS address_city TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS address_state TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS address_zip TEXT;
