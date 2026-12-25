// @vitest-environment jsdom
import { describe,it,expect,vi,afterEach } from 'vitest';
import { cleanup,render,screen,fireEvent } from '@testing-library/react';
import type { Coin,MarketPrint,NPC,PlayerMarketFlow } from '@engine';
import { BotProfile,BotRoster,LiveMarketFlow } from './crowd-ui';
import { mergeFills,personalPrints } from './market-history';
afterEach(cleanup);
const actor:NPC={id:'npc:4',name:'Mara 02',role:'Regular observer',avatarSeed:12345,sharePct:0.5,cash:220,tokens:450,costBasis:20,buys:5,sells:2,lastTradeTime:99,state:'holding',initialCash:250,initialTokens:400};
const fill:MarketPrint={id:'npc:fill:1',time:99,seq:1,side:'buy',source:'npc',npcId:actor.id,role:actor.role,quantity:4,notional:3,price:.75,markPrice:.77};
describe('live crowd presentation uses engine data',()=>{
 it('renders exact ten-second swap/volume counters and opens roster',()=>{
  const coin={buys10s:14,sells10s:6,volume10s:81.25,lastTradeTime:100,listedAt:50} as Coin,open=vi.fn();
  render(<LiveMarketFlow coin={coin} at={100} live lang="en" count={36} onBots={open}/>);
  const panel=screen.getByTestId('market-activity');
  expect(panel.getAttribute('data-swaps')).toBe('20');expect(panel.getAttribute('data-buys')).toBe('14');expect(panel.getAttribute('data-sells')).toBe('6');expect(panel.getAttribute('data-volume')).toBe('81.25');
  fireEvent.click(screen.getByTestId('open-bot-roster'));expect(open).toHaveBeenCalledOnce();
 });
 it('displays the exact bot portfolio and recent matching fills, not fabricated trades',()=>{
  const other={...fill,id:'other',npcId:'another',notional:123456};
  render(<BotProfile actor={actor} lang="en" fills={[fill,other]} at={100} close={()=>{}}/>);
  const profile=screen.getByTestId('bot-profile');expect(profile.getAttribute('data-token-holdings')).toBe('450');expect(profile.getAttribute('data-cash')).toBe('220');expect(profile.getAttribute('data-buys')).toBe('5');expect(profile.getAttribute('data-bot-state')).toBe('holding');
  expect(profile.textContent).toContain('3 SIM');expect(profile.textContent).not.toContain('123456');
 });
 it('paginates the NPC inbox without dropping receipts or rendering the entire archive on mobile',()=>{
  const awareNews=Array.from({length:513},(_,i)=>({id:'wave-'+i,time:100}));
  render(<BotProfile actor={{...actor,awareNews}} lang="en" fills={[]} at={100} close={()=>{}}/>);
  const inbox=screen.getByTestId('bot-news-inbox');
  const ids=()=>Array.from(inbox.querySelectorAll('[data-aware-news-id]'),n=>n.getAttribute('data-aware-news-id'));
  expect(inbox.getAttribute('data-count')).toBe('513');expect(ids()).toHaveLength(12);expect(ids()[0]).toBe('wave-512');
  fireEvent.click(screen.getByTestId('bot-inbox-next'));expect(ids()).toHaveLength(12);expect(ids()[0]).toBe('wave-500');
  fireEvent.click(screen.getByTestId('bot-inbox-prev'));expect(ids()[0]).toBe('wave-512');
 });
 it('keeps stable bot IDs and selects correct roster profile',()=>{
  const select=vi.fn(),second={...actor,id:'npc:5',name:'Elis 03',avatarSeed:678,state:'cooldown' as const,buys:100};
  const view=render(<BotRoster actors={[actor,second]} holding={false} lang="ru" select={select}/>);
  const buttons=view.container.querySelectorAll('button[data-bot-id]');expect(buttons[0].getAttribute('data-bot-id')).toBe(second.id);
  fireEvent.click(buttons[0]);expect(select).toHaveBeenCalledWith(second);
 });
 it('marks a model-supplied Chinese-language fictional NPC without marking others',()=>{
  const themed:NPC={...actor,id:'npc:fictional-cn',name:'中文',theme:'cn'};
  const u=render(<BotProfile actor={themed} fills={[]} at={100} lang="en" close={()=>{}}/>);
  expect(screen.getByTestId('bot-profile').getAttribute('data-bot-language')).toBe('zh');
  expect(u.container.querySelector('[lang="zh-Hans"]')?.textContent).toBe('中文');
  u.rerender(<BotProfile actor={actor} fills={[]} at={100} lang="en" close={()=>{}}/>);
  expect(screen.getByTestId('bot-profile').hasAttribute('data-bot-language')).toBe(false);
 });
 it('recovers personal marker from canonical older tape only; skips fake/compacted receipts and dedupes',()=>{
  const flow=(id:string,time:number,anchor?:true):PlayerMarketFlow=>({id,coinId:'coin',time,side:'buy',factor:1.02,quantity:2,notional:4,price:2,...(anchor?{anchor}: {})});
  const player={...fill,id:'player:order-1',orderId:'order-1',time:10,source:'player' as const};
  const engine={fills:vi.fn((id:string,time:number)=>id==='coin'&&time===10?[player]:[fill])};
  const own=personalPrints(engine,'coin',[flow('order-1',10),flow('old-anchor',20,true),flow('no-engine-receipt',50),flow('future',500)],100);
  expect(own).toEqual([player]);expect(mergeFills([fill,player],own)).toEqual([fill,player]);expect(engine.fills).toHaveBeenCalledTimes(2);
 });
});
