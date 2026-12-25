// @vitest-environment jsdom
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {createMarket,initialStudioState,appendStudioCoin,isTradeAccount,NPC_ROSTER_SIZE} from '@engine';
import {applyGuestStudioGrant} from '../../engine/src/trading';
import fixture from '../../engine/fixtures/v13-retained-studio-account.json';
import PopulationSummary from './PopulationSummary';
import {BotRoster,BotProfile,LiveMarketFlow} from './crowd-ui';
import FailureNotice from './FailureNotice';
import {GUEST_TRADE_KEY,V15_GUEST_TRADE_KEY,migrateGuestAccount} from './guest-trading';
import {GUEST_STUDIO_KEY,V15_GUEST_STUDIO_KEY,migrateGuestStudio,readGuestStudio} from './guest-studio';
import {useWorld,market,mutate} from './data';
import {emptyProgress} from '../../server/src/contract';

beforeEach(()=>{
 localStorage.clear();let lock:Promise<unknown>=Promise.resolve();
 Object.defineProperty(navigator,'locks',{configurable:true,value:{request:(_key:string,fn:()=>unknown)=>{const next=lock.then(fn,fn);lock=next;return next;}}});
});
afterEach(cleanup);
const id=()=>crypto.randomUUID();

describe('actual funded NPC population and bounded roster',()=>{
 it('reflects engine population, unique trader counts, queries and actual individual model in a bounded DOM',()=>{
   const sim=createMarket('population-client-case',{count:3}).seek(73),snap=sim.snapshot(),actual=snap.npcPopulation!;
   expect(actual.total).toBe(snap.coins.length*NPC_ROSTER_SIZE);
   expect(actual.active10s).toBeLessThanOrEqual(actual.active60s);expect(actual.active60s).toBeLessThanOrEqual(actual.total);
   const p=render(<PopulationSummary snapshot={snap} lang="ru"/>),panel=screen.getByTestId('market-population');
   expect(panel.getAttribute('data-funded')).toBe(String(actual.total));expect(panel.getAttribute('data-active')).toBe(String(actual.active10s));expect(panel.getAttribute('data-active60')).toBe(String(actual.active60s));p.unmount();
   const detail=sim.detail(snap.coins[0].id)!,actors=detail.participants,c=detail.coin,click=vi.fn();
   const view=render(<><LiveMarketFlow coin={c} at={snap.time} live lang="en" count={actors.length} onBots={click}/><BotRoster actors={actors} holding={false} lang="en" select={click}/></>);
   const roster=screen.getByTestId('bot-roster'),flow=screen.getByTestId('market-activity');
   expect(roster.getAttribute('data-total')).toBe(String(NPC_ROSTER_SIZE));expect(flow.getAttribute('data-npc-active')).toBe(String(c.npcActive10s));
   expect(roster.querySelectorAll('[data-bot-id]').length).toBeLessThanOrEqual(24);
   const first=roster.querySelector('[data-bot-id]')!.getAttribute('data-bot-id');
   fireEvent.click(screen.getByTestId('bot-roster-next'));expect(roster.getAttribute('data-page')).toBe('2');
   expect(roster.querySelector('[data-bot-id]')!.getAttribute('data-bot-id')).not.toBe(first);
   const actor=actors[123];fireEvent.change(screen.getByTestId('bot-roster-search'),{target:{value:actor.id}});
   const results=roster.querySelectorAll('[data-bot-id]');expect(results.length).toBeGreaterThan(0);expect(results.length).toBeLessThanOrEqual(24);
   const chosen=roster.querySelector<HTMLElement>('[data-bot-id="'+actor.id+'"]')!;fireEvent.click(chosen);expect(click).toHaveBeenCalledWith(actor);
   fireEvent.change(screen.getByTestId('bot-roster-search'),{target:{value:''}});
   fireEvent.change(screen.getByTestId('bot-roster-goal'),{target:{value:actor.profile!.goal}});
   expect(Number(roster.getAttribute('data-filtered'))).toBe(actors.filter(a=>a.profile?.goal===actor.profile!.goal).length);
   view.unmount();render(<BotProfile actor={actor} lang="en" fills={detail.fills} at={snap.time} close={()=>{}}/>);
   const objectives=screen.getByTestId('bot-objectives');expect(objectives.getAttribute('data-goal')).toBe(actor.profile!.goal);expect(objectives.getAttribute('data-risk')).toBe(String(actor.profile!.risk));
   expect(actor.memory!.trades).toBe(actor.buys+actor.sells);
 },30_000);
 it('renders only the real engine failure warning/outcome, not a fabricated risk statistic',()=>{
   let coin:ReturnType<ReturnType<typeof createMarket>['coin']>=null;
   const sim=createMarket('pop-failure-ui',{count:3,scenario:'fraud'});
   for(let tick=0;tick<=24_000;tick+=180){const candidate=sim.seek(tick).snapshot().coins.find(c=>c.failure);if(candidate){coin=candidate;break;}}
   expect(coin?.failure).toBeTruthy();
   render(<FailureNotice coin={coin!} lang="en"/>);const notice=screen.getByTestId('coin-failure');
   expect(notice.getAttribute('data-kind')).toBe(coin!.failure!.kind);expect(notice.getAttribute('data-phase')).toBe(coin!.failure!.phase);
   expect(notice.textContent).toContain('Fictional scenario');
 },60_000);
 it('retains existing v1.5 records/one-time bonus byte-for-byte; old and current replay frames are distinct',async()=>{
   const oldStudio=appendStudioCoin(initialStudioState(),{name:'Historic forest',ticker:'FOREST6',description:'Original token',theme:'nature'},{seed:'pop-frozen',id:'sc-'+id(),createdTick:3,requestId:id()}),raw=JSON.stringify(oldStudio);
   const original:unknown=fixture.account;if(!isTradeAccount(original))throw Error('Archived fixture invalid');
   const wallet=applyGuestStudioGrant(original),cash=JSON.stringify(wallet);
   localStorage.setItem(V15_GUEST_TRADE_KEY,cash);localStorage.setItem(V15_GUEST_STUDIO_KEY,raw);
   await Promise.all([migrateGuestAccount(),migrateGuestStudio()]);
   expect(localStorage.getItem(GUEST_TRADE_KEY)).toBe(cash);expect(localStorage.getItem(GUEST_STUDIO_KEY)).toBe(raw);
   localStorage.setItem(V15_GUEST_TRADE_KEY,'null');localStorage.setItem(V15_GUEST_STUDIO_KEY,'null');
   expect(readGuestStudio()).toEqual(oldStudio);expect(await migrateGuestAccount()).toEqual(wallet);
   const p=emptyProgress(),seed=market().seed;
   useWorld.setState({user:null,status:'offline',ready:true,notice:'',busy:false,snapshot:market().snapshot(),progress:{...p,studio:oldStudio,trading:wallet}});
   expect(await mutate({action:'saveReplay',label:'Frozen',seed,tick:7})).toBe(true);
   expect(await mutate({action:'saveReplay',label:'Frozen',seed,tick:7,model:'crowd-2'})).toBe(true);
   expect(await mutate({action:'saveReplay',label:'Frozen',seed,tick:7,model:'crowd-3'})).toBe(true);
   expect(useWorld.getState().progress.replays.map(r=>r.model)).toEqual(['crowd-3',undefined]);
   const oldEngine=createMarket('replay-compat',{count:3,model:'crowd-2'}).seek(12);
   expect(oldEngine.detail(oldEngine.snapshot().coins[0].id)!.participants.length).toBe(72);
 },30_000);
});
