import { createMarket, type PlayerMarketFlow } from "../../engine/src/index.js";
import type { StudioState } from "../../engine/src/studio.js";
import type { Clock } from "./contract.js";
export const LIVE_COUNT = 120;
export function activeWorld(
  seed: string,
  startedAt: Date,
  now = () => Date.now(),
) {
  const engine = createMarket(seed, { count: LIVE_COUNT });
  // Private account projection is only used synchronously inside a request;
  // the public engine/clock never stores an account's orders or pool effects.
  const personal = createMarket(seed, { count: LIVE_COUNT });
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
  function personalQuote(id: string, flow: readonly PlayerMarketFlow[], studio?: StudioState, snap=sample()) {
    const inPublicBoard=snap.coins.some(c=>c.id===id);
    // Do not interleave asynchronous work while this scratch view is assigned.
    try {
      personal.setStudio(studio).setPlayerFlow(flow).seek(snap.tick);
      const coin=personal.coin(id);
      const active=inPublicBoard || !!(coin && studio?.coins.some(c=>c.id===id && c.seed===seed && c.createdTick<=snap.tick) && coin.listedAt<=snap.time && coin.listedUntil>=snap.time);
      return { market:coin?{...coin,impactTime:snap.time}:null, time:snap.time, active };
    } finally { personal.setStudio().setPlayerFlow([]); }
  }
  return {
    clock,
    personalQuote,
    sample,
    coin: (id: string) => {
      sample();
      return engine.detail(id)?.coin ?? null;
    },
    kind: (id: string) => {
      sample();
      return engine.investigationKind(id);
    },
    grade: (id: string, optionIndex: number) => {
      sample();
      return engine.grade(id, optionIndex);
    },
  };
}
export type World = ReturnType<typeof activeWorld>;
