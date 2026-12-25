import { describe, expect, it } from 'vitest';
import type { Candle } from '@engine';
import { minPriceStep, priceText, scaledCandle, syncCandles } from './chart-series';
const bar = (time: number, close = 1): Candle => ({ time, open: 1, high: Math.max(1, close), low: Math.min(1, close), close, volume: close === 1 ? 0 : 25 });
describe('Chart uses engine candles without rebuilding during normal rolling windows', () => {
  it('finalizes the previous active candle before appending newly sealed bars', () => {
    const first = [bar(1), bar(2), bar(3)];
    const result = syncCandles(first, [bar(2), bar(3, 5), bar(4, 4), bar(5, 3)]);
    expect(result.replace).toBe(false);
    expect(result.updates.map(x => x.time)).toEqual([3,4,5]);
    expect(result.rows.map(x => x.time)).toEqual([1,2,3,4,5]);
    expect(result.rows[2].close).toBe(5);
  });
  it('retains the left buffer for rolling 1-second windows, bounded by occasional compaction', () => {
    let rows = [bar(1), bar(2), bar(3)];
    for (let i = 4; i <= 10; i++) {
      const p = syncCandles(rows, [bar(i - 2), bar(i - 1), bar(i)], 12);
      expect(p.replace).toBe(false);
      rows = p.rows;
    }
    expect(rows.length).toBe(10);
    const p = syncCandles(rows, [bar(10),bar(11),bar(12),bar(13)], 12);
    expect(p.replace).toBe(true);
    expect(p.rows.map(x => x.time)).toEqual([10,11,12,13]);
  });
  it('replaces history on rewind, historical correction, or disjoint snapshots', () => {
    const source = [bar(1), bar(2), bar(3)];
    expect(syncCandles(source, [bar(1), bar(2)]).replace).toBe(true);
    expect(syncCandles(source, [bar(2, 4), bar(3), bar(4)]).replace).toBe(true);
    expect(syncCandles(source, [bar(4)]).replace).toBe(true);
  });
  it('scales all four price values by fixed supply without changing quote-denominated volume', () => {
    const c = {time:10,open:2,high:9,low:1,close:3,volume:17};
    expect(scaledCandle(c,'marketCap', 100)).toEqual({time:10,open:200,high:900,low:100,close:300,volume:17});
    expect(scaledCandle(c,'price', 100)).toEqual(c);
    expect(scaledCandle(bar(10), 'marketCap', 100).volume).toBe(0);
  });
  it('handles tiny prices without displaying zero or churning the minimum step on every tick', () => {
    expect(priceText(0.000000000125)).toBe('1.250e-10');
    expect(minPriceStep(0.000102)).toBe(minPriceStep(0.000108));
  });
});
