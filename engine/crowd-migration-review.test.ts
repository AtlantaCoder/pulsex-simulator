import {describe,expect,it} from 'vitest';
import fixture from './fixtures/v12-retained-paper-account.json';
import {CURRENT_TRADE_MODEL,applyTrade,createMarket,EPOCH,isTradeAccount,type TradeAccount} from './src';

// This exact ledger was generated with release 1.2.0 at commit c27b6e0;
// preserving a user's balances is separate from changing the fictional market model.
const loaded:unknown=fixture.account;
describe('independent migration from a populated v1.2 AMM wallet',()=>{
 it('preserves finite real prior SIM balances, fractional holdings and all receipt identities',()=>{
  expect(isTradeAccount(loaded)).toBe(true);
  const a=structuredClone(loaded) as TradeAccount;
  expect(a.cash).toBe(451.48);expect(a.realized).toBe(1.49);
  expect(a.positions[0]).toMatchObject({quantity:12.820144,cost:50.01});
  expect(a.history).toHaveLength(2);expect(a.marketFlow).toHaveLength(2);
  const e=createMarket(fixture.seed,{count:fixture.count}).setPlayerFlow(a.marketFlow).seek(fixture.tick+11);
  // The model changed: old receipts remain in the wallet, not fictitious fills
  // on the revised public curve. Existing positions are explicitly re-marked.
  const legacyTape=e.fills(a.positions[0].coinId,EPOCH+20,EPOCH+e.tick+1);
  expect(legacyTape.filter(p=>p.source==='player')).toEqual([]);
  const c=e.coin(a.positions[0].coinId)!;
  expect(c).toBeDefined();expect(Number.isFinite(c.price+c.liquidity)).toBe(true);
  expect(c.price).toBeGreaterThan(0);
  const newOrder={id:'review-v13-advance',coinId:c.id,revision:a.revision,side:'buy' as const,amount:2};
  const b=applyTrade(a,newOrder,c,e.snapshot().time);
  expect(isTradeAccount(b)).toBe(true);expect(b.revision).toBe(a.revision+1);
  expect(b.history.slice(1)).toEqual(a.history);
  expect(b.cash).toBeCloseTo(a.cash+b.history[0].cashDelta,2);
  expect(b.positions[0].quantity).toBeCloseTo(a.positions[0].quantity+b.history[0].quantity,6);
  e.setPlayerFlow(b.marketFlow);
  const player=e.fills(c.id,EPOCH+e.tick,EPOCH+e.tick+1).filter(p=>p.source==='player');
  expect(player).toHaveLength(1);
  expect(player[0].orderId).toBe(newOrder.id);
  expect(b.history[0].amm!.flow.model).toBe(CURRENT_TRADE_MODEL);
  expect(player[0].quantity).toBe(b.history[0].quantity);
  expect(player[0].notional).toBeCloseTo(b.history[0].amm!.flow.notional,5);
  expect(player[0].markPrice).toBeCloseTo(c.price*b.history[0].amm!.flow.factor**2,8);
  expect(a).toEqual(fixture.account);
 });
 it('rejects an unknown or mismatched model marker and does not rewrite a validated old receipt',()=>{
  const a=structuredClone(loaded) as TradeAccount;
  const old=a.marketFlow!.at(-1)!;
  // These are synthetic malformed persistence cases, not supported API inputs.
  expect(isTradeAccount({...a,marketFlow:[...a.marketFlow!.slice(0,-1),{...old,model:'unsupported'}]})).toBe(false);
  expect(isTradeAccount({...a,marketFlow:[...a.marketFlow!.slice(0,-1),{...old,model:'crowd-1'}]})).toBe(false);
 });
 it('never applies an imported player balance to the public engine or another guest',()=>{
  const a=structuredClone(loaded) as TradeAccount;
  const e=createMarket(fixture.seed,{count:fixture.count}).seek(fixture.tick+11);
  const id=a.positions[0].coinId, global=e.coin(id), tape=e.fills(id,EPOCH+25,EPOCH+e.tick+1);
  const publicEngine=createMarket(fixture.seed,{count:fixture.count}).seek(e.tick);
  e.setPlayerFlow(a.marketFlow);
  expect(publicEngine.coin(id)).toEqual(global);expect(publicEngine.fills(id,EPOCH+25,EPOCH+e.tick+1)).toEqual(tape);
  e.setPlayerFlow([]);
  expect(e.coin(id)).toEqual(global);expect(e.fills(id,EPOCH+25,EPOCH+e.tick+1)).toEqual(tape);
 });
});
