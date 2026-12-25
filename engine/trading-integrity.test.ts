import { describe, expect, it } from "vitest";
import { applyTrade, initialTradeAccount, isTradeAccount, MAX_HISTORY } from "./src/trading";
import type { TradeMarket, TradeOrder } from "./src/trade-types";

const coin:TradeMarket={id:"coin-fixture",ticker:"MINT",price:2.5,liquidity:120_000,volume:15_000};
const o=(idx:number,side:"buy"|"sell",amount:number,revision:number):TradeOrder=>({id:"order-audit-"+String(idx).padStart(6,"0"),side,amount,revision,coinId:coin.id});
describe("independent deterministic SIM ledger invariants",()=>{
 it("a constant-price series of 130 round trips never creates SIM across spread, fees or rounded fractional liquidations",()=>{
  let a=initialTradeAccount(),previousCash=a.cash;
  const first=o(0,"buy",4.81,0);let now=1710000000;
  for(let i=0;i<130;i++){
   const buy=i===0?first:o(i*2,"buy",4.81,a.revision);
   const p=applyTrade(a,buy,coin,now++);
   expect(a.positions).toHaveLength(0);expect(isTradeAccount(p)).toBe(true);
   expect(p.positions[0].quantity).toBeGreaterThan(0);
   a=applyTrade(p,o(i*2+1,"sell",p.positions[0].quantity,p.revision),coin,now++);
   expect(isTradeAccount(a)).toBe(true);expect(a.positions).toHaveLength(0);
   expect(a.cash).toBeGreaterThanOrEqual(0);expect(a.cash).toBeLessThan(previousCash);
   expect(a.cash).toBeCloseTo(500+a.realized,2);previousCash=a.cash;
  }
  expect(a.revision).toBe(260);expect(a.history.length).toBeLessThanOrEqual(MAX_HISTORY);
  expect(()=>applyTrade(a,first,coin,now)).toThrow();expect(a.revision).toBe(260);
 });
 it("validating malformed JSON balances is fail-closed and does not synthesize a replacement grant",()=>{
  const base=initialTradeAccount();
  for(const changed of [{cash:Infinity},{cash:NaN},{cash:-1},{cash:1000},{cash:0.001},{revision:-1},{positions:{}},{history:{}},{positions:[{coinId:"coin-fixture",ticker:"MINT",quantity:1,cost:0}]}]){
   expect(isTradeAccount({...base,...changed})).toBe(false);
  }
  expect(applyTrade(base,o(0,"buy",9,0),coin,1710000000).cash).toBeLessThan(500);expect(base.cash).toBe(500);
 });
 it("invalid market and fee inputs cannot debit the account or create a synthetic position",()=>{
  const a=initialTradeAccount();
  for(const c of [{...coin,id:"another-coin"},{...coin,price:0},{...coin,price:NaN},{...coin,liquidity:-1}]){
   expect(()=>applyTrade(a,o(0,"buy",10,0),c,1710000000)).toThrow();
  }
  expect(a).toEqual(initialTradeAccount());
 });
});
