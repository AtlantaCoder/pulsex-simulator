BEGIN;
CREATE TABLE "GameTradeReceipt" (
  "playerId" uuid NOT NULL REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "orderId" varchar(96) NOT NULL,
  "intent" jsonb NOT NULL,
  PRIMARY KEY ("playerId","orderId")
);
-- v1 state is JSONB. Preserve every existing field and never reset a previously initialized ledger.
UPDATE "PlayerState"
SET data = jsonb_set(data, '{trading}', '{"version":1,"revision":0,"cash":500,"realized":0,"fees":0,"positions":[],"history":[]}'::jsonb)
WHERE jsonb_typeof(data)='object' AND NOT (data ? 'trading');
COMMIT;
