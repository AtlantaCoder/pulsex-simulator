// @vitest-environment jsdom
import {beforeEach,afterEach,describe,it,expect} from 'vitest';
import fixture from '../../engine/fixtures/v16-retained-risk-review.json';
import {displayedGuestAccount,executeGuest,GUEST_TRADE_KEY,V16_GUEST_TRADE_KEY,migrateGuestAccount} from './guest-trading';
import {GUEST_STUDIO_KEY,V16_GUEST_STUDIO_KEY,migrateGuestStudio,readGuestStudio} from './guest-studio';
import {applyGuestStudioGrant,createMarket,CURRENT_TRADE_MODEL,EPOCH,isTradeAccount,type StudioState,type TradeAccount} from '@engine';

let queue:Promise<unknown>=Promise.resolve(),locks:string[]=[];
beforeEach(()=>{
 localStorage.clear();locks=[];queue=Promise.resolve();
 Object.defineProperty(navigator,'locks',{configurable:true,value:{request:(key:string,fn:()=>unknown)=>{locks.push(key);const r=queue.then(fn);queue=r.catch(()=>{});return r;}}});
});
afterEach(()=>localStorage.clear());
describe('independent migration of a real populated v1.6 guest wallet and studio',()=>{
 it('migrates exact bytes only once, retains guest credit, rejects duplicate spending and survives a stale old tab',async()=>{
  const studio=structuredClone(fixture.studio) as StudioState,account=structuredClone(fixture.account) as TradeAccount;
  const rawWallet=JSON.stringify(account),rawStudio=JSON.stringify(studio);
  localStorage.setItem(V16_GUEST_TRADE_KEY,rawWallet);localStorage.setItem(V16_GUEST_STUDIO_KEY,rawStudio);
  const [a,b]=await Promise.all([migrateGuestAccount(),migrateGuestStudio()]);
  expect(a).toEqual(account);expect(b).toEqual(studio);
  expect(localStorage.getItem(GUEST_TRADE_KEY)).toBe(rawWallet);
  expect(localStorage.getItem(GUEST_STUDIO_KEY)).toBe(rawStudio);
  expect(applyGuestStudioGrant(a)).toBe(a);
  const e=createMarket(fixture.seed,{count:fixture.count}).setStudio(studio).setPlayerFlow(account.marketFlow).seek(fixture.tick+11);
  const c=e.coin(account.positions[0].coinId)!;
  const quote=()=>({market:c,time:EPOCH+e.tick});
  const order={id:'review-new-v17-wallet-purchase',coinId:c.id,side:'buy' as const,revision:a.revision,amount:10};
  const [first,retry]=await Promise.all([executeGuest(order,quote),executeGuest(order,quote)]);
  expect(retry).toEqual(first);expect(isTradeAccount(first)).toBe(true);
  expect(first.revision).toBe(a.revision+1);expect(first.history.slice(1)).toEqual(a.history);expect(first.history[0].amm?.flow.model).toBe(CURRENT_TRADE_MODEL);
  expect(first.cash).toBeCloseTo(a.cash+first.history[0].cashDelta,2);expect(first.guestGrant).toEqual(a.guestGrant);
  const persisted=localStorage.getItem(GUEST_TRADE_KEY);
  localStorage.setItem(V16_GUEST_TRADE_KEY,'null');localStorage.setItem(V16_GUEST_STUDIO_KEY,'null');
  expect(await migrateGuestAccount()).toEqual(first);expect(await migrateGuestStudio()).toEqual(studio);
  expect(localStorage.getItem(GUEST_TRADE_KEY)).toBe(persisted);expect(readGuestStudio()).toEqual(studio);
  expect(new Set(locks).size).toBe(1);
 });
 it('a partial removal of new-version state does not silently re-migrate old values or issue a second grant',async()=>{
  localStorage.setItem(V16_GUEST_TRADE_KEY,JSON.stringify(fixture.account));localStorage.setItem(V16_GUEST_STUDIO_KEY,JSON.stringify(fixture.studio));
  await Promise.all([migrateGuestAccount(),migrateGuestStudio()]);
  localStorage.removeItem(GUEST_TRADE_KEY);localStorage.removeItem(GUEST_STUDIO_KEY);
  expect(displayedGuestAccount().cash).toBe(0);
  await expect(migrateGuestAccount()).rejects.toThrow('BAD_STATE');
  await expect(migrateGuestStudio()).rejects.toThrow('BAD_STATE');
  expect(localStorage.getItem(GUEST_TRADE_KEY)).toBeNull();expect(localStorage.getItem(GUEST_STUDIO_KEY)).toBeNull();
 });
});
