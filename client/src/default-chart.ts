import type { Coin } from '@engine';
/** Pick one active, adequately liquid fictional listing without using future prints.
 * Known synthetic listing lifetime prevents selecting a project about to retire.
 * Harmonic-like minimum of recent activity and rolling activity avoids picking a
 * one-off burst when another project has a sustained flow. */
export function defaultChart(coins: readonly Coin[], now: number): Coin | undefined {
  const eligible = coins.filter(c => c.liquidity >= 5000 && now - c.listedAt >= 120 && c.listedUntil - now >= 120);
  const pool = eligible.length ? eligible : coins.filter(c => c.liquidity >= 2000 && c.listedUntil > now);
  const strength = (c: Coin) => Math.min((c.buys10s+c.sells10s)*6,(c.buys5m+c.sells5m)/5);
  return [...(pool.length ? pool : coins)].sort((a,b) => strength(b)-strength(a) || b.buys5m+b.sells5m-a.buys5m-a.sells5m || b.liquidity-a.liquidity || a.id.localeCompare(b.id))[0];
}
