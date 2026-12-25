import type { Candle } from '@engine';

// Only the engine supplies prices and volume. These are display/transport helpers,
// never a synthetic candle generator.
export type ChartMetric = 'price' | 'marketCap';
export const candleEqual = (a: Candle, b: Candle) =>
  a.time === b.time && a.open === b.open && a.high === b.high &&
  a.low === b.low && a.close === b.close && a.volume === b.volume;

export function scaledCandle(c: Candle, metric: ChartMetric, supply: number): Candle {
  const factor = metric === 'marketCap' && Number.isFinite(supply) && supply > 0 ? supply : 1;
  return { ...c, open: c.open * factor, high: c.high * factor, low: c.low * factor, close: c.close * factor };
}

/** Reuse the existing chart's left buffer when a rolling engine window advances.
 * Update the former active candle first, then append every new candle; an older
 * revision or rewind requires replacement. Bounded compaction is infrequent. */
export function syncCandles(previous: Candle[], next: Candle[], maxRetained = 600): {
  replace: boolean; rows: Candle[]; updates: Candle[];
} {
  const reset = () => ({ replace: true, rows: next, updates: [] });
  if (!previous.length || !next.length) return reset();
  const last = previous[previous.length - 1];
  const at = next.findIndex(x => x.time === last.time);
  if (at < 0 || next[0].time < previous[0].time) return reset();
  const start = previous.length - 1 - at;
  if (start < 0) return reset();
  for (let i = 0; i < at; i++) {
    if (!candleEqual(previous[start + i], next[i])) return reset();
  }
  if (previous.length + next.length - at - 1 > Math.max(next.length, maxRetained)) return reset();
  const updates = next.slice(at + (candleEqual(last, next[at]) ? 1 : 0));
  return { replace: false, updates, rows: [...previous.slice(0, -1), ...next.slice(at)] };
}

const ordinary = new Intl.NumberFormat('en-US', { maximumFractionDigits: 8 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
export function priceText(value: number, metric: ChartMetric = 'price'): string {
  if (!Number.isFinite(value)) return '—';
  if(Math.abs(value)>=1e15)return value.toExponential(3);
  if (metric === 'marketCap' && Math.abs(value) >= 1e4) return compact.format(value);
  if (Math.abs(value) >= 1e8) return compact.format(value);
  if (value !== 0 && Math.abs(value) < 1e-8) return value.toExponential(3);
  return ordinary.format(value);
}
export function minPriceStep(price: number): number {
  return Number.isFinite(price) && price > 0
    ? 10 ** Math.max(-12, Math.min(0, Math.floor(Math.log10(price)) - 4)) : 1e-8;
}
