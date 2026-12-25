import type { Prisma } from "@prisma/client";
import { applyTrade, isTradeAccount, TradeError, type TradeOrder } from "../../engine/src/trading.js";
import type { Progress } from "./contract.js";
import type { World } from "./world.js";
import { Problem } from "./validation.js";

export function checkedProgress(value: unknown): Progress {
  const p = value as Progress | null;
  // The additive v2 migration initializes only pre-v2 records. Never mint again if an
  // initialized ledger becomes unreadable, even on an unrelated progress mutation.
  if (!p || typeof p !== "object" || !isTradeAccount(p.trading)) {
    throw new Problem(503, "Paper account unavailable");
  }
  return p;
}

export async function executePaperOrder(tx: Prisma.TransactionClient, playerId: string, p: Progress,
  order: TradeOrder, world: World): Promise<void> {
  const intent = JSON.stringify({ coinId: order.coinId, side: order.side, amount: order.amount,
    revision: order.revision, limitPrice: order.limitPrice ?? null });
  // Parent holds the account row lock. This small, non-expiring per-account key index
  // prevents charging a retry even after its full receipt leaves the visible history.
  const prior = await tx.$queryRaw<{ matches: boolean }[]>`
    SELECT (intent = ${intent}::jsonb) AS matches FROM "GameTradeReceipt"
    WHERE "playerId"=${playerId}::uuid AND "orderId"=${order.id}`;
  if (prior.length) {
    if (!prior[0].matches) throw new Problem(409, "DUPLICATE_CONFLICT");
    return;
  }
  const {market,time,active} = world.personalQuote(order.coinId,p.trading.marketFlow??[]);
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
}
