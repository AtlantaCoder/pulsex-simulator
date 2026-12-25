// @vitest-environment jsdom
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import Studio from './Studio';
import NewsPage from './NewsPage';
import {BotProfile} from './crowd-ui';
import {market,submitStudio,useWorld,mutate} from './data';
import {GUEST_TRADE_KEY,V171_GUEST_TRADE_KEY,migrateGuestAccount,displayedGuestAccount} from './guest-trading';
import {GUEST_STUDIO_KEY,V171_GUEST_STUDIO_KEY,migrateGuestStudio,readGuestStudio} from './guest-studio';
import {appendStudioCoin,appendStudioAttention,initialStudioState,EPOCH,isTradeAccount} from '@engine';
import {applyGuestStudioGrant} from '../../engine/src/trading';
import {emptyProgress} from '../../server/src/contract';
import fixture from '../../engine/fixtures/v13-retained-studio-account.json';
import verified from '../../shared/real-news-snapshot.json';
import {parseRealNews} from '../../shared/real-news';
import {scenarioStats} from './stress-ui';
vi.mock('./edition',()=>({offlineEdition:true}));

beforeEach(()=>{
 localStorage.clear();let lock:Promise<unknown>=Promise.resolve();
 Object.defineProperty(navigator,'locks',{configurable:true,value:{request:(_key:string,fn:()=>unknown)=>{const next=lock.then(fn,fn);lock=next;return next;}}});
 market().setStudio(initialStudioState()).setPlayerFlow([]).seek(12);
 useWorld.setState({user:null,status:'offline',ready:true,notice:'',busy:false,snapshot:market().snapshot(),progress:emptyProgress()});
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
const id=()=>crypto.randomUUID();
const field=(key:string,value:string)=>fireEvent.change(screen.getByTestId(key),{target:{value}});
describe('bounded stress UI and separate public context',()=>{
 it('runs real explicit strength/duration, tagged receipt, shared cooldown, and actual NPC model emotion; inspiration only fills draft',async()=>{
   const click=vi.fn(),view=render(<Studio openCoin={click} openNews={click}/>);
   const idea=screen.getAllByTestId('studio-trend-idea')[0];
   fireEvent.click(idea);expect((screen.getByTestId('studio-token-ticker') as HTMLInputElement).value).toBe(idea.getAttribute('data-ticker'));
   expect(readGuestStudio().coins.length).toBe(0);
   const target=market().snapshot().coins[0];
   fireEvent.click(screen.getByTestId('studio-scenario-dump'));field('studio-dump-coin',target.id);
   field('studio-scenario-strength','extreme');field('studio-scenario-duration','180');
   const stress=screen.getByTestId('studio-stress-preview');expect(stress.getAttribute('data-strength')).toBe('extreme');expect(stress.textContent).toContain('not a forecast');
   fireEvent.click(screen.getByTestId('studio-dump-start'));expect(readGuestStudio().attention).toBeUndefined();fireEvent.click(screen.getByTestId('studio-dump-confirm'));
   await waitFor(()=>expect(screen.getByTestId('studio-dump-receipt')).toBeTruthy(),{timeout:40_000});
   const event=readGuestStudio().attention![0],receipt=screen.getByTestId('studio-dump-receipt');
   expect(event.strength).toBe('extreme');expect(event.duration).toBe(180);expect(event.kind).toBe('dump');
   expect(receipt.getAttribute('data-duration')).toBe('180');expect(receipt.getAttribute('data-strength')).toBe('extreme');
   expect(screen.getByTestId('studio-dump-cooldown').getAttribute('data-seconds')).toBe('210');
   const article=market().newsById(event.id)!;expect(article.scenarioDuration).toBe(180);expect(article.scenarioStrength).toBe('extreme');
   expect(receipt.getAttribute('data-recipients')).toBe(String(article.delivery!.recipients));
   expect((await submitStudio({action:'pump',requestId:id(),coinId:target.id},'guest')).error).toBe('COOLDOWN');
   act(()=>{market().step(3);useWorld.setState({snapshot:market().snapshot()});});
   const now=market().snapshot(),actual=scenarioStats(market(),target.id,event.id,EPOCH+event.createdTick,now.time+1);
   expect(receipt.getAttribute('data-buys')).toBe(String(actual.buys));expect(receipt.getAttribute('data-sells')).toBe(String(actual.sells));
   if(actual.change!==undefined)expect(Number(screen.getByTestId('studio-observed-move').getAttribute('data-value'))).toBeCloseTo(actual.change,6);
   expect(displayedGuestAccount().cash).toBe(500);view.unmount();
   const actor=market().detail(target.id)!.participants.find(a=>a.psychology)!;
   render(<BotProfile actor={actor} lang="en" fills={[]} at={now.time} close={()=>{}}/>);
   const mood=screen.getByTestId('bot-emotion');expect(mood.getAttribute('data-emotion')).toBe(actor.psychology!.emotion);expect(mood.getAttribute('data-decisions')).toBe(String(actor.psychology!.decisions));
 },90_000);
 it('renders only validated dated real sources, without automatic requests or game mutation in offline edition',()=>{
   const fetchMock=vi.fn();vi.stubGlobal('fetch',fetchMock);
   const before=JSON.stringify(useWorld.getState().progress),state=parseRealNews(verified)!;
   render(<NewsPage id="real" openCoin={()=>{}} openNews={()=>{}}/>);
   const panel=screen.getByTestId('real-news-panel');expect(panel.getAttribute('data-offline')).toBe('true');expect(panel.getAttribute('data-fetched-at')).toBe(state.fetchedAt);
   expect(screen.getAllByTestId('real-news-item').length).toBe(state.items.length);
   for(const a of screen.getAllByTestId('real-news-source'))expect(a.getAttribute('href')?.startsWith('https://')).toBe(true);
   expect(screen.queryByTestId('real-news-refresh')).toBeNull();expect(fetchMock).not.toHaveBeenCalled();expect(JSON.stringify(useWorld.getState().progress)).toBe(before);
   expect(screen.queryByTestId('studio-news-effect')).toBeNull();
 });
 it('migrates 1.7.1 prior wallet/bonus and unmarked old scenario byte exactly, and saves explicit model 5 separately',async()=>{
   const seed=market().seed,coinId='sc-'+id(),s=appendStudioCoin(initialStudioState(),{name:'Quiet forest',ticker:'FOREST8',description:'Original token',theme:'nature'},{seed,id:coinId,createdTick:3,requestId:id()});
   const old=appendStudioAttention(s,{coinId},{seed,id:'sw-'+id(),createdTick:8,requestId:id()});
   const raw=JSON.stringify(old),original:unknown=fixture.account;if(!isTradeAccount(original))throw Error('Archived fixture invalid');
   const wallet=applyGuestStudioGrant(original),cash=JSON.stringify(wallet);
   localStorage.setItem(V171_GUEST_STUDIO_KEY,raw);localStorage.setItem(V171_GUEST_TRADE_KEY,cash);
   await Promise.all([migrateGuestStudio(),migrateGuestAccount()]);
   expect(localStorage.getItem(GUEST_STUDIO_KEY)).toBe(raw);expect(localStorage.getItem(GUEST_TRADE_KEY)).toBe(cash);
   localStorage.setItem(V171_GUEST_STUDIO_KEY,'null');localStorage.setItem(V171_GUEST_TRADE_KEY,'null');
   expect(readGuestStudio()).toEqual(old);expect(readGuestStudio().attention![0].strength).toBeUndefined();expect(await migrateGuestAccount()).toEqual(wallet);
   for(const model of ['crowd-4','crowd-5'] as const)expect(await mutate({action:'saveReplay',label:'One frame',seed,tick:12,model})).toBe(true);
   expect(useWorld.getState().progress.replays.map(r=>r.model)).toEqual(['crowd-5','crowd-4']);
 });
});
