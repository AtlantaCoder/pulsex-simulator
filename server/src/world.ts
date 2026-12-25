import { createMarket, EPOCH, CURRENT_TRADE_MODEL, type PlayerMarketFlow } from "../../engine/src/index.js";
import { canPublishAt } from "../../engine/src/world-identity.js";
import { STUDIO_LIFETIME_TICKS, type StudioState } from "../../engine/src/studio.js";
import type { Clock } from "./contract.js";
export const LIVE_COUNT = 120;
export function activeWorld(
  seed: string,
  startedAt: Date,
  now = () => Date.now(),
) {
  const engine = createMarket(seed, { count: LIVE_COUNT, model:CURRENT_TRADE_MODEL, npcLaunches:true });
  // Private account projection is only used synchronously inside a request;
  // the public engine/clock never stores an account's orders or pool effects.
  const personal = createMarket(seed, { count: LIVE_COUNT, model:CURRENT_TRADE_MODEL, npcLaunches:true });
  function clock(): Clock {
    return {
      revision: 1,
      seed,
      tick: Math.max(
        0,
        Math.min(0x7fffffff, Math.floor((now() - startedAt.getTime()) / 1000)),
      ),
      count: LIVE_COUNT,
    };
  }
  let cachedTick = -1;
  let snapshot: ReturnType<typeof engine.snapshot>;
  function sample() {
    const { tick } = clock();
    if (tick !== cachedTick) {
      engine.seek(tick);
      snapshot = engine.snapshot();
      cachedTick = tick;
    }
    return snapshot;
  }
  function hasPublicListing(id:string, at=clock()) {
    return canPublishAt(seed,id,at.tick) && (id.startsWith("nx-")||parseInt(id.split("-")[2],36)<LIVE_COUNT);
  }
  function hasActiveListing(id:string,studio:StudioState,at=clock()) {
    return hasPublicListing(id,at) || studio.coins.some(c=>c.id===id&&c.seed===seed&&c.createdTick<=at.tick&&at.tick<c.createdTick+STUDIO_LIFETIME_TICKS);
  }
  function personalQuote(id: string, flow: readonly PlayerMarketFlow[], studio?: StudioState, at=clock()) {
    // A single order needs one private pool, not all 120 public tapes. Active
    // canonical listing membership is derivable exactly from seed and clock.
    const time=EPOCH+at.tick;
    const inPublicBoard=hasPublicListing(id,at);
    // Do not interleave asynchronous work while this scratch view is assigned.
    try {
      personal.setStudio(studio).setPlayerFlow(flow).seek(at.tick);
      const coin=personal.coin(id);
      const active=inPublicBoard || !!(coin && studio?.coins.some(c=>c.id===id && c.seed===seed && c.createdTick<=at.tick) && coin.listedAt<=time && coin.listedUntil>=time);
      return { market:coin?{...coin,impactTime:time}:null, time, active };
    } finally { personal.setStudio().setPlayerFlow([]); }
  }
  return {
    clock,
    personalQuote,
    hasActiveListing,
    hasPublicTicker: (ticker:string,at=clock())=>engine.seek(at.tick).hasLiveTicker(ticker),
    sample,
    coin: (id: string) => engine.seek(clock().tick).coin(id),
    kind: (id: string) => engine.seek(clock().tick).investigationKind(id),
    grade: (id: string, optionIndex: number) => engine.seek(clock().tick).grade(id, optionIndex),
  };
}
export type World = ReturnType<typeof activeWorld>;
