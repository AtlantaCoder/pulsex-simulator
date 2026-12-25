// @vitest-environment jsdom
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import Studio from './Studio';
import NewsPage from './NewsPage';
import {BotProfile} from './crowd-ui';
import {market,submitStudio,useWorld} from './data';
import {GUEST_TRADE_KEY,V14_GUEST_TRADE_KEY,migrateGuestAccount} from './guest-trading';
import {GUEST_STUDIO_KEY,LEGACY_GUEST_STUDIO_KEY,migrateGuestStudio,readGuestStudio} from './guest-studio';
import {appendStudioCoin,appendStudioPost,initialStudioState,EPOCH} from '@engine';
import {applyGuestStudioGrant,isTradeAccount} from '../../engine/src/trading';
import {emptyProgress} from '../../server/src/contract';
import fixture from '../../engine/fixtures/v13-retained-studio-account.json';

beforeEach(()=>{
  localStorage.clear();let lock:Promise<unknown>=Promise.resolve();
  Object.defineProperty(navigator,'locks',{configurable:true,value:{request:(_key:string,fn:()=>unknown)=>{const next=lock.then(fn,fn);lock=next;return next;}}});
  market().setStudio(initialStudioState()).setPlayerFlow([]).seek(50);
  useWorld.setState({user:null,status:'offline',ready:true,notice:'',busy:false,snapshot:market().snapshot(),progress:emptyProgress()});
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
const input=(id:string,v:string)=>fireEvent.change(screen.getByTestId(id),{target:{value:v}});
const req=()=>crypto.randomUUID();

describe('broadcast awareness rendered from actual private market',()=>{
 it('one click publishes to the full live roster; unrelated NPC inbox links correct item immediately',async()=>{
   const click=vi.fn();
   const target=market().snapshot().coins[0],other=market().snapshot().coins[1],tick=market().tick;
   const view=render(<Studio openCoin={()=>{}} openNews={click}/>);
   input('studio-news-coin',target.id);input('studio-news-kind','fake');input('studio-news-title','Fictional cloud cat');input('studio-news-body','A made up story in the fictional game world.');
   fireEvent.click(screen.getByTestId('studio-news-publish'));await waitFor(()=>expect(screen.getByTestId('studio-broadcast-receipt')).toBeTruthy(),{timeout:20_000});
   const post=readGuestStudio().posts[0],news=market().newsById(post.id)!;
   expect(post.broadcast).toBe(true);
   const receipt=screen.getByTestId('studio-broadcast-receipt');
   expect(news.delivery!.at).toBe(EPOCH+tick);
   const frame=market().snapshot();
   expect(news.delivery!.pools).toBe(frame.coins.filter(c=>c.listedAt<=frame.time&&c.listedUntil>=frame.time).length);
   expect(receipt.getAttribute('data-recipients')).toBe(String(news.delivery!.recipients));
   expect(receipt.textContent).toContain('received instantly');
   view.unmount();
   const actor=market().detail(other.id)!.participants.at(-1)!;
   const own=actor.awareNews!.find(a=>a.id===post.id);
   expect(own?.time).toBe(news.delivery!.at);
   const profile=render(<BotProfile actor={actor} lang="en" fills={[]} at={EPOCH+tick} close={()=>{}} newsById={id=>market().newsById(id)} openNews={click}/>);
   const inbox=screen.getByTestId('bot-news-inbox');
   expect(inbox.textContent).toContain('Fictional cloud cat');
   expect(inbox.textContent).toContain('Fictional falsehood');
   const row=inbox.querySelector<HTMLElement>('[data-aware-news-id="'+post.id+'"]')!;
   expect(row.getAttribute('data-seen-at')).toBe(String(news.delivery!.at));fireEvent.click(row);expect(click).toHaveBeenCalledWith(post.id);
   profile.unmount();
   const feed=render(<NewsPage id={post.id} openCoin={()=>{}} openNews={click}/>);
   expect(feed.container.querySelector('[data-studio-delivery="'+post.id+'"]')?.getAttribute('data-pools')).toBe(String(news.delivery!.pools));
   expect(screen.getAllByText(/Fictional falsehood/).length).toBeGreaterThan(0);
   expect(screen.getByTestId('studio-news-effect').textContent).toContain('target coin');
 },60_000);
 it('preserves real previous wallet, one-time bonus and exact older private post under a versioned lock',async()=>{
   const seed=market().seed,tick=market().tick,token='sc-'+req(),coinMeta={id:token,seed,createdTick:tick,requestId:req()};
   const coin=appendStudioCoin(initialStudioState(),{name:'Quiet birch',ticker:'QB1',description:'Original guest listing',theme:'nature'},coinMeta);
   const created=appendStudioPost(coin,{coinId:token,kind:'report',title:'Archived headline',body:'Old article with original scope'},{id:'sn-'+req(),seed,createdTick:tick,requestId:req()});
   const legacy={...created,coins:created.coins.map(c=>{const x={...c};delete x.broadcastLaunch;return x;}),posts:created.posts.map(p=>{const copy={...p};delete copy.broadcast;return copy;})};
   const original:unknown=fixture.account; if(!isTradeAccount(original))throw Error('Invalid archived fixture');
   const wallet=applyGuestStudioGrant(original),rawWallet=JSON.stringify(wallet),rawStudio=JSON.stringify(legacy);
   localStorage.setItem(V14_GUEST_TRADE_KEY,rawWallet);localStorage.setItem(LEGACY_GUEST_STUDIO_KEY,rawStudio);
   await Promise.all([migrateGuestAccount(),migrateGuestStudio()]);
   expect(localStorage.getItem(GUEST_TRADE_KEY)).toBe(rawWallet);
   expect(localStorage.getItem(GUEST_STUDIO_KEY)).toBe(rawStudio);
   market().setStudio(readGuestStudio());expect(market().newsById(legacy.posts[0].id)?.delivery).toBeUndefined();
   localStorage.setItem(LEGACY_GUEST_STUDIO_KEY,'null');localStorage.setItem(V14_GUEST_TRADE_KEY,'null');
   expect(await migrateGuestStudio()).toEqual(legacy);expect(await migrateGuestAccount()).toEqual(wallet);
   const old=legacy.posts[0],retry=await submitStudio({action:'publishNews',coinId:old.coinId,kind:old.kind,title:old.title,body:old.body,requestId:old.requestId},'guest');
   expect(retry.id).toBe(old.id);expect(readGuestStudio().posts[0].broadcast).toBeUndefined();
   const result=await submitStudio({action:'publishNews',coinId:token,kind:'report',title:'New story',body:'A new fictional dispatch',requestId:req()},'guest');
   expect(result.id).toBeTruthy();expect(readGuestStudio().posts[1].broadcast).toBe(true);
   expect((await migrateGuestAccount()).guestGrant).toEqual(wallet.guestGrant);
   localStorage.removeItem(GUEST_STUDIO_KEY);await expect(migrateGuestStudio()).rejects.toThrow('BAD_STATE');
 });
});
