import { isStudioState } from "../../engine/src/studio.js";
import type { Prisma } from "@prisma/client";
import { applyTrade, isTradeAccount, TradeError, type TradeOrder } from "../../engine/src/trading.js";
import type { Progress } from "./contract.js";
import type { World } from "./world.js";
import { Problem } from "./validation.js";

// Only these persisted wallet fields belong to an authenticated account.
// In particular an offline-only guest grant is NEVER an authorized ledger entry.
const accountWalletFields = new Set(["version","revision","cash","realized","fees","positions","history","marketFlow"]);
export function checkedProgress(value: unknown): Progress {
  const p = value as Progress | null;
  // The additive v2 migration initializes only pre-v2 records. Never mint again if an
  // initialized ledger becomes unreadable, even on an unrelated progress mutation.
  if (!p || typeof p !== "object" || !isTradeAccount(p.trading) ||
      Object.keys(p.trading).some(k => !accountWalletFields.has(k))) {
    throw new Problem(503, "Paper account unavailable");
  }
  // The SQL migration initializes absent v1.3 studios only. Never erase a
  // damaged authoritative branch or silently create a replacement ledger.
  if (!isStudioState(p.studio)) throw new Problem(503, "Studio unavailable");
  return p;
}

export async function executePaperOrder(tx: Prisma.TransactionClient, playerId: string, p: Progress,
  order: TradeOrder, world: World): Promise<boolean> {
  const intent = JSON.stringify({ coinId: order.coinId, side: order.side, amount: order.amount,
    revision: order.revision, limitPrice: order.limitPrice ?? null });
  // Parent holds the account row lock. This small, non-expiring per-account key index
  // prevents charging a retry even after its full receipt leaves the visible history.
  const prior = await tx.$queryRaw<{ matches: boolean }[]>`
    SELECT (intent = ${intent}::jsonb) AS matches FROM "GameTradeReceipt"
    WHERE "playerId"=${playerId}::uuid AND "orderId"=${order.id}`;
  if (prior.length) {
    if (!prior[0].matches) throw new Problem(409, "DUPLICATE_CONFLICT");
    return false;
  }
  const {market,time,active} = world.personalQuote(order.coinId,p.trading.marketFlow??[],p.studio);
  const held = p.trading.positions.some((pos) => pos.coinId === order.coinId && pos.quantity > 0);
  // Archive lookup is only reachable when closing an OWNED position. No purchases
  // against future IDs, reheated replay quotes or inactive projects.
  if (!market || (!active && !(order.side === "sell" && held))) throw new Problem(404, "PROJECT_UNAVAILABLE");
  try {
    p.trading = applyTrade(p.trading, order, market, time);
  } catch (e) {
    if (!(e instanceof TradeError)) throw e;
    const status = e.code === "BAD_STATE" || e.code === "INVALID_MARKET" ? 503 :
      e.code === "INVALID_ORDER" || e.code === "TOO_SMALL" ? 400 : 409;
    throw new Problem(status, e.code);
  }
  await tx.$executeRaw`INSERT INTO "GameTradeReceipt" ("playerId","orderId",intent)
    VALUES (${playerId}::uuid,${order.id},${intent}::jsonb)`;
  return true;
}

/** Preserve native PostgreSQL JSONB values of already-sealed immutable fills
 * and retained non-anchor flows. Recomputing a new settlement necessarily
 * changes the live ledger and may compact anchors, but must not round-trip
 * prior receipt numbers or unrelated private Studio state. The caller holds
 * the same player row lock throughout settlement and persistence. */
export async function savePaperLedger(tx:Prisma.TransactionClient,playerId:string,p:Progress) {
  const encoded=JSON.stringify(p.trading);
  await tx.$executeRaw`
    WITH next AS (SELECT ${encoded}::jsonb AS ledger)
    UPDATE "PlayerState" AS ps
    SET data = jsonb_set(ps.data,'{trading}',
      jsonb_set(
        jsonb_set(next.ledger,'{history}',COALESCE((
          SELECT jsonb_agg(COALESCE(prior.val,fresh.val) ORDER BY fresh.n)
          FROM jsonb_array_elements(next.ledger->'history') WITH ORDINALITY AS fresh(val,n)
          LEFT JOIN jsonb_array_elements(ps.data->'trading'->'history') AS prior(val)
          ON prior.val->>'id'=fresh.val->>'id'
        ),'[]'::jsonb)),
        '{marketFlow}', COALESCE((
          SELECT jsonb_agg(COALESCE(prior.val,fresh.val) ORDER BY fresh.n)
          FROM jsonb_array_elements(COALESCE(next.ledger->'marketFlow','[]'::jsonb)) WITH ORDINALITY AS fresh(val,n)
          LEFT JOIN jsonb_array_elements(COALESCE(ps.data->'trading'->'marketFlow','[]'::jsonb)) AS prior(val)
          ON prior.val->>'id'=fresh.val->>'id' AND NOT (fresh.val ? 'anchor') AND NOT (prior.val ? 'anchor')
        ),'[]'::jsonb))
    )
    FROM next WHERE ps."playerId"=${playerId}::uuid
  `;
}
