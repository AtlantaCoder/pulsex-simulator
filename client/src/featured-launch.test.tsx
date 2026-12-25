// @vitest-environment jsdom
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {appendStudioCoin,createMarket,initialStudioState,EPOCH,STUDIO_NEWS_DURATION,isTradeAccount} from '@engine';
import {applyGuestStudioGrant} from '../../engine/src/trading';
import fixture from '../../engine/fixtures/v13-retained-studio-account.json';
import FeaturedLaunch from './FeaturedLaunch';
import {migrateGuestStudio,readGuestStudio,GUEST_STUDIO_KEY,V141_GUEST_STUDIO_KEY} from './guest-studio';
import {migrateGuestAccount,GUEST_TRADE_KEY,V141_GUEST_TRADE_KEY} from './guest-trading';

beforeEach(()=>{
 localStorage.clear();
 let lock:Promise<unknown>=Promise.resolve();
 Object.defineProperty(navigator,'locks',{configurable:true,value:{request:(_key:string,fn:()=>unknown)=>{const next=lock.then(fn,fn);lock=next;return next;}}});
});
afterEach(cleanup);
const id=()=>crypto.randomUUID();
const seed='launch-feature-test',tick=12,draft={name:'Lunar leaf',ticker:'LUNR42',theme:'space' as const,description:'Fictional animated leaf mascot'};
function made(){
 const oldId='sc-'+id(),newId='sc-'+id();
 const original=appendStudioCoin(initialStudioState(),{...draft,ticker:'OLD42'},{id:oldId,seed,createdTick:tick-5,requestId:id()});
 const legacy={...original,coins:original.coins.map(c=>{const copy={...c};delete copy.broadcastLaunch;return copy;})};
 const current=appendStudioCoin(legacy,draft,{id:newId,seed,createdTick:tick,requestId:id()});
 return {legacy,current,oldId,newId};
}

describe('featured launch presentation and old browser branch',()=>{
 it('pins real new launches above rankings for exactly the announced window; never pins old listings',()=>{
   const {current,oldId,newId}=made(),m=createMarket(seed,{count:6}).setStudio(current).seek(tick),open=vi.fn();
   const snap=m.snapshot(),news=m.newsById('launch:'+newId)!;
   const ui=render(<FeaturedLaunch snapshot={snap} lang="en" open={open}/>);
   const area=screen.getByTestId('featured-launch'),card=area.querySelector<HTMLElement>('[data-featured-coin-id="'+newId+'"]')!;
   expect(area.querySelector('[data-featured-coin-id="'+oldId+'"]')).toBeNull();
   expect(card.getAttribute('data-launch-recipients')).toBe(String(news.delivery!.recipients));
   expect(news.delivery!.at).toBe(EPOCH+tick);
   expect(area.textContent).toContain('not a ranking');
   expect(card.getAttribute('data-launch-seconds')).toBe(String(STUDIO_NEWS_DURATION));
   fireEvent.click(card);expect(open).toHaveBeenCalledWith(newId);
   const other=snap.coins.find(c=>c.id!==newId&&c.id.startsWith('px-'))!;
   expect(m.detail(other.id)!.participants.every(n=>n.awareNews?.some(a=>a.id===news.id&&a.time===news.delivery!.at))).toBe(true);
   ui.rerender(<FeaturedLaunch snapshot={m.seek(tick+STUDIO_NEWS_DURATION).snapshot()} lang="ru" open={open}/>);
   expect(screen.queryByTestId('featured-launch')).toBeNull();
   expect(m.coin(newId)).toBeTruthy();
 });
 it('migrates 1.4.1 bytes exactly once including unmarked launch and claimed wallet bonus',async()=>{
   const {legacy}=made(),json=JSON.stringify(legacy),original:unknown=fixture.account;
   if(!isTradeAccount(original))throw Error('Invalid original fixture');
   const wallet=applyGuestStudioGrant(original),cash=JSON.stringify(wallet);
   localStorage.setItem(V141_GUEST_STUDIO_KEY,json);localStorage.setItem(V141_GUEST_TRADE_KEY,cash);
   await Promise.all([migrateGuestStudio(),migrateGuestAccount()]);
   expect(localStorage.getItem(GUEST_STUDIO_KEY)).toBe(json);
   expect(localStorage.getItem(GUEST_TRADE_KEY)).toBe(cash);
   localStorage.setItem(V141_GUEST_STUDIO_KEY,'null');localStorage.setItem(V141_GUEST_TRADE_KEY,'null');
   expect(readGuestStudio()).toEqual(legacy);expect(await migrateGuestAccount()).toEqual(wallet);
   expect(readGuestStudio().coins[0].broadcastLaunch).toBeUndefined();
 });
});
