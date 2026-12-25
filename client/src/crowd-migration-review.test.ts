// @vitest-environment jsdom
import {beforeEach,describe,it,expect} from 'vitest';
import fixture from '../../engine/fixtures/v12-retained-paper-account.json';
import {displayedGuestAccount,executeGuest,GUEST_TRADE_KEY,migrateGuestAccount} from './guest-trading';
import {createMarket,type TradeAccount} from '@engine';

const oldKey='pulsex:v1:guestTrading';
let locks:string[]=[];
beforeEach(()=>{
 localStorage.clear();locks=[];
 Object.defineProperty(navigator,'locks',{configurable:true,value:{request:(key:string,fn:()=>unknown)=>{locks.push(key);return Promise.resolve().then(fn);}}});
});
describe('old browser version cannot overwrite the migrated guest wallet',()=>{
 it('copies a genuine v1.2 save once under the original lock, then keeps it separate from stale writes',async()=>{
  const legacy=JSON.stringify(fixture.account);localStorage.setItem(oldKey,legacy);
  expect(displayedGuestAccount().cash).toBe(fixture.account.cash);
  await migrateGuestAccount();
  expect(GUEST_TRADE_KEY).not.toBe(oldKey);
  expect(locks).toContain(oldKey);
  expect(JSON.parse(localStorage.getItem(GUEST_TRADE_KEY)!)).toEqual(fixture.account);
  expect(localStorage.getItem(oldKey)).toBe(legacy);
  const a=displayedGuestAccount(), e=createMarket(fixture.seed,{count:fixture.count}).setPlayerFlow(a.marketFlow).seek(fixture.tick+11);
  const c=e.coin(a.positions[0].coinId)!;
  const newer=await executeGuest({id:'independent-upgrade-tab',coinId:c.id,revision:a.revision,side:'buy',amount:2},()=>({market:c,time:e.snapshot().time}));
  const durable=localStorage.getItem(GUEST_TRADE_KEY);
  expect(newer.revision).toBe(a.revision+1);expect(newer.cash).toBeCloseTo(a.cash+newer.history[0].cashDelta,2);
  // An old version already in an open tab knows only its old key; even
  // a subsequently corrupted/overwritten old key cannot damage this wallet.
  localStorage.setItem(oldKey,'null');await migrateGuestAccount();
  expect(localStorage.getItem(GUEST_TRADE_KEY)).toBe(durable);
  expect(displayedGuestAccount()).toEqual(newer);
  expect(locks.every(k=>k===oldKey)).toBe(true);
 });
 it('fails closed on a malformed pre-upgrade save rather than starting with a new grant',async()=>{
  localStorage.setItem(oldKey,'null');
  expect(displayedGuestAccount().cash).toBe(0);
  await migrateGuestAccount().catch(()=>{});
  const m=createMarket(fixture.seed,{count:fixture.count}).snapshot().coins[0];
  const order={id:'bad-old-save',coinId:m.id,revision:0,side:'buy' as const,amount:2};
  await expect(executeGuest(order,()=>({market:m,time:m.marketTime}))).rejects.toThrow();
  expect(localStorage.getItem(oldKey)).toBe('null');
  expect(displayedGuestAccount().cash).toBe(0);
 });
 it('does not silently reload a stale legacy backup after a partial deletion of the authoritative new key',async()=>{
  localStorage.setItem(oldKey,JSON.stringify(fixture.account));await migrateGuestAccount();
  localStorage.removeItem(GUEST_TRADE_KEY);
  expect(displayedGuestAccount().cash).toBe(0);
  await migrateGuestAccount().catch(()=>{});
  expect(displayedGuestAccount().cash).toBe(0);
  expect(localStorage.getItem(GUEST_TRADE_KEY)).toBeNull();
 });
 it('a stale version cannot reintroduce a fresh 500 grant over an intentionally migrated empty account',async()=>{
  const legacy:TradeAccount={version:1,revision:0,cash:500,fees:0,realized:0,positions:[],history:[]};
  localStorage.setItem(oldKey,JSON.stringify(legacy));await migrateGuestAccount();
  const e=createMarket(fixture.seed,{count:fixture.count}), c=e.snapshot().coins.find(x=>x.liquidity>1500)!;
  const b=await executeGuest({id:'first-crowd',coinId:c.id,revision:0,side:'buy',amount:10},()=>({market:c,time:e.snapshot().time}));
  localStorage.removeItem(oldKey);await migrateGuestAccount();
  expect(displayedGuestAccount()).toEqual(b);expect(displayedGuestAccount().cash).toBe(500+b.history[0].cashDelta);
 });
});
