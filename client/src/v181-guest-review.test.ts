// @vitest-environment jsdom
import {beforeEach,afterEach,describe,it,expect} from 'vitest';
import fixture from '../../engine/fixtures/v18-sixteen-wave-review.json';
import {GUEST_STUDIO_KEY,V18_GUEST_STUDIO_KEY,migrateGuestStudio,editGuestStudio,readGuestStudio} from './guest-studio';
import {GUEST_TRADE_KEY,V18_GUEST_TRADE_KEY,migrateGuestAccount,displayedGuestAccount} from './guest-trading';
import {appendStudioAttention,applyGuestStudioGrant,type StudioState,type TradeAccount} from '@engine';
let queue:Promise<unknown>=Promise.resolve(),locks:string[]=[];
beforeEach(()=>{localStorage.clear();locks=[];queue=Promise.resolve();Object.defineProperty(navigator,'locks',{configurable:true,value:{request:(key:string,fn:()=>unknown)=>{locks.push(key);const r=queue.then(fn);queue=r.catch(()=>{});return r;}}});});afterEach(()=>localStorage.clear());
const {target,seed,tick}=fixture;
const draft={coinId:target,kind:'dump' as const};
const meta={id:'sw-35a33cab-4abc-4abc-bac0-000000000017',seed,createdTick:tick,requestId:'review-old16-to-new17'};
describe('independent active v1.8 guest capacity migration',()=>{
 it('copies old16 and original credited wallet byte-for-byte, persists 17 once, stale prior tab cannot overwrite or regrant',async()=>{
  const state=structuredClone(fixture.studio) as StudioState,wallet=structuredClone(fixture.wallet) as TradeAccount,raw=JSON.stringify(state),balance=JSON.stringify(wallet);
  localStorage.setItem(V18_GUEST_STUDIO_KEY,raw);localStorage.setItem(V18_GUEST_TRADE_KEY,balance);
  const [a,s]=await Promise.all([migrateGuestAccount(),migrateGuestStudio()]);expect(a).toEqual(wallet);expect(s).toEqual(state);expect(localStorage.getItem(GUEST_STUDIO_KEY)).toBe(raw);expect(localStorage.getItem(GUEST_TRADE_KEY)).toBe(balance);
  const [b,c]=await Promise.all([editGuestStudio(x=>appendStudioAttention(x,draft,meta)),editGuestStudio(x=>appendStudioAttention(x,draft,meta))]);expect(b).toEqual(c);expect(b.attention).toHaveLength(17);expect(b.attention!.slice(0,16)).toEqual(state.attention);
  const raw17=localStorage.getItem(GUEST_STUDIO_KEY)!;expect(localStorage.getItem(V18_GUEST_STUDIO_KEY)).toBe(raw);localStorage.setItem(V18_GUEST_STUDIO_KEY,'null');localStorage.setItem(V18_GUEST_TRADE_KEY,'null');
  expect(await migrateGuestStudio()).toEqual(b);expect(await migrateGuestAccount()).toEqual(a);expect(readGuestStudio()).toEqual(b);expect(localStorage.getItem(GUEST_STUDIO_KEY)).toBe(raw17);expect(localStorage.getItem(GUEST_TRADE_KEY)).toBe(balance);expect(applyGuestStudioGrant(a)).toBe(a);expect(new Set(locks).size).toBe(1);
  localStorage.removeItem(GUEST_STUDIO_KEY);localStorage.removeItem(GUEST_TRADE_KEY);expect(displayedGuestAccount().cash).toBe(0);await expect(migrateGuestStudio()).rejects.toThrow('BAD_STATE');await expect(migrateGuestAccount()).rejects.toThrow('BAD_STATE');expect(localStorage.getItem(GUEST_TRADE_KEY)).toBeNull();expect(localStorage.getItem(GUEST_STUDIO_KEY)).toBeNull();
 });
});
