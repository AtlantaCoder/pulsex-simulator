import {describe,expect,it} from 'vitest';
import {appendStudioCoin,appendStudioPost,createMarket,EPOCH,applyTrade,applyGuestStudioGrant,initialTradeAccount,isTradeAccount,initialStudioState,NPC_ROSTER_SIZE,type TradeAccount} from './src';
const uuid=(i:number)=>'cd1b7b08-739b-455f-aba4-'+String(i).padStart(12,'0');
const seed='studio-replay',coinId='sc-'+uuid(1),launch=61,postAt=98;
const meta=(type:string,n:number,t:number)=>({id:type+'-'+uuid(n),requestId:uuid(n+100),seed,createdTick:t});
const mint=appendStudioCoin(initialStudioState(),{name:'Nebula Petals',ticker:'PETAL',description:'A fictional drifting flower.',theme:'space'},meta('sc',1,launch));
const post={title:'Fictional pollen flash',body:'The imaginary garden reports a flash in its sky.',kind:'fake' as const,coinId};
const branch=appendStudioPost(mint,post,meta('sn',2,postAt));
describe('Studio private simulated launch and newsroom',()=>{
 it('starts on its own tick with no free cash/holdings, preserves receipts and remains researchable after leaving the live board',()=>{
  const wallet=initialTradeAccount(), e=createMarket(seed,{count:3}).setStudio(branch);
  expect(e.seek(launch-1).coin(coinId)).toBeNull();expect(e.newsById('launch:'+coinId)).toBeNull();
  const c=e.seek(launch).coin(coinId)!;expect(c.supply).toBe(1000000);// The new fictional model preallocates seeded launch depth at birth;
  // the exact legacy pool remains replayable under its old model.
  const k=c.baseReserve*c.quoteReserve;expect(k).toBeGreaterThanOrEqual(1500*1500/.05-1e-4);expect(k).toBeLessThanOrEqual(10000*10000/.05+1e-3);
  const old=createMarket(seed,{count:3,model:'crowd-4'}).setStudio(mint).seek(launch).coin(coinId)!;
  expect(old.baseReserve*old.quoteReserve).toBeCloseTo(200000*10000,2);
  expect(e.detail(coinId)!.participants).toHaveLength(NPC_ROSTER_SIZE);expect(e.snapshot().coins.map(c=>c.id)).toContain(coinId);
  expect(e.newsById('launch:'+coinId)?.fictional).toBe(true);expect(wallet.cash).toBe(500);expect(wallet.positions).toEqual([]);
  const bought=applyTrade(wallet,{id:'studio-funded-buy',revision:0,side:'buy',coinId,amount:20},c,EPOCH+launch);
  expect(isTradeAccount(bought)).toBe(true);expect(bought.cash).toBe(480);e.setPlayerFlow(bought.marketFlow);
  expect(e.fills(coinId,EPOCH+launch,EPOCH+launch+1).some(f=>f.orderId==='studio-funded-buy')).toBe(true);
  e.seek(c.listedUntil-EPOCH+1);expect(e.snapshot().coins.some(x=>x.id===coinId)).toBe(false);expect(e.coin(coinId)?.id).toBe(coinId);expect(e.detail(coinId)).not.toBeNull();
 });
 it('accepts a still-active canonical listing only in its own world, with historical rather than current validation',()=>{
  const e=createMarket(seed,{count:3}).seek(130),c=e.snapshot().coins[0];
  const d={...post,coinId:c.id};const record=appendStudioPost(initialStudioState(),d,meta('sn',3,130));
  expect(e.setStudio(record).newsById(record.posts[0].id)?.coinIds).toEqual([c.id]);
  expect(()=>appendStudioPost(initialStudioState(),d,{...meta('sn',4,130),seed:'another-world'})).toThrow('NOT_FOUND');
  expect(()=>appendStudioPost(initialStudioState(),d,meta('sn',4,c.listedUntil-EPOCH+1))).toThrow('NOT_FOUND');
  expect(()=>appendStudioPost(mint,post,meta('sn',4,launch+7*86400))).toThrow('NOT_FOUND');
 });
 it('never backdates attention. Content stays on its private world; true fills cause graph marks, not publication itself',()=>{
  const e=createMarket(seed,{count:1}).setStudio(branch).seek(postAt), baseline=createMarket(seed,{count:1}).setStudio(mint).seek(postAt);
  expect(e.fills(coinId,EPOCH+launch,EPOCH+postAt+1)).toEqual(baseline.fills(coinId,EPOCH+launch,EPOCH+postAt+1));
  expect(e.coin(coinId)?.price).toBe(baseline.coin(coinId)?.price);expect(e.newsById('sn-'+uuid(2))?.studioKind).toBe('fake');
  e.seek(postAt+100);baseline.seek(postAt+100);
  const a=e.fills(coinId,EPOCH+launch,EPOCH+postAt+101), links=a.filter(x=>x.studioNewsId==='sn-'+uuid(2));
  expect(links.length).toBeGreaterThan(0);expect(links.every(p=>p.time>EPOCH+postAt&&p.time<=EPOCH+postAt+90&&p.quantity>0&&p.notional>0)).toBe(true);
  expect(a).not.toEqual(baseline.fills(coinId,EPOCH+launch,EPOCH+postAt+101));
  expect(e.candles(coinId,'5S',30).at(-1)?.close).toBeCloseTo(e.coin(coinId)!.price,12);
  expect(e.detail(coinId)?.events.some(x=>x.newsId==='sn-'+uuid(2))).toBe(true);expect(e.seek(postAt-1).newsById('sn-'+uuid(2))).toBeNull();
 });
});
describe('one fixed local guest prize',()=>{
 const market={id:'coin-test',ticker:'TEST',price:1,liquidity:10_000_000,volume:10_000};
 it('grants exactly once, survives trades before and after the receipt, never fabricates a trade',()=>{
  const ordinary=applyTrade(initialTradeAccount(),{id:'one',revision:0,coinId:'coin-test',side:'buy',amount:20},market,1);
  const g=applyGuestStudioGrant(ordinary);expect(g.cash).toBe(1480);expect(g.revision).toBe(1);expect(g.history).toBe(ordinary.history);
  expect(ordinary.cash).toBe(480);expect(g.guestGrant).toEqual({id:'studio-owner-1000',cents:100000,afterRevision:1});
  const spent=applyTrade(g,{id:'two',revision:1,coinId:'coin-test',side:'buy',amount:1100},market,2);
  expect(isTradeAccount(spent)).toBe(true);expect(applyGuestStudioGrant(spent)).toBe(spent);
  expect(isTradeAccount({...spent,guestGrant:{...spent.guestGrant,afterRevision:2}})).toBe(false);
  expect(isTradeAccount({...g,guestGrant:{id:'other',cents:100000,afterRevision:1}})).toBe(false);
  expect(isTradeAccount({...g,guestGrant:{...g.guestGrant,cents:100001}})).toBe(false);
  expect(isTradeAccount({...g,cash:2480})).toBe(false);expect(isTradeAccount({...ordinary,guestGrant:g.guestGrant})).toBe(false);
  const clean=initialTradeAccount();expect(clean.cash).toBe(500);expect(isTradeAccount(applyGuestStudioGrant(clean))).toBe(true);
  expect(()=>applyGuestStudioGrant({...clean,cash:600} as TradeAccount)).toThrow('BAD_STATE');
 });
});
