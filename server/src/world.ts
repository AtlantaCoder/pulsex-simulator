import { createMarket, type PlayerMarketFlow } from "../../engine/src/index.js";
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
  function personalQuote(id: string, flow: readonly PlayerMarketFlow[]) {
    const snap=sample(), active=snap.coins.some(c=>c.id===id);
    // Do not interleave asynchronous work while this scratch view is assigned.
    personal.setPlayerFlow(flow).seek(snap.tick);
    try {
      const coin=personal.coin(id);
      return { market:coin?{...coin,impactTime:snap.time}:null, time:snap.time, active };
    } finally { personal.setPlayerFlow([]); }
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
