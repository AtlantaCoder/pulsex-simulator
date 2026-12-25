import { createMarket } from "../../engine/src/index.js";
import type { Clock } from "./contract.js";
export const LIVE_COUNT = 120;
export function activeWorld(
  seed: string,
  startedAt: Date,
  now = () => Date.now(),
) {
  const engine = createMarket(seed, { count: LIVE_COUNT });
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
  return {
    clock,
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
