BEGIN;
-- Add only the new personal creative branch. Do not initialize a wallet, update
-- trading receipts, or overwrite either existing Studio data or malformed data.
UPDATE "PlayerState"
SET data=jsonb_set(data,'{studio}','{"version":1,"coins":[],"posts":[]}'::jsonb)
WHERE jsonb_typeof(data)='object' AND NOT (data ? 'studio');
COMMIT;
