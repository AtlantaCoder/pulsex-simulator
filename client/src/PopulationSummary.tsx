import {Activity,Clock3,UsersRound} from 'lucide-react';
import type {MarketSnapshot} from '@engine';
import {number,tr,type Lang} from './shared';
import './population.css';

/** Model-derived unique counts. Never estimate active actors from total swaps
 * or multiply the number of listings in the UI. */
export default function PopulationSummary({snapshot,lang}:{snapshot:MarketSnapshot;lang:Lang}){
 const p=snapshot.npcPopulation;if(!p)return null;
 return <section className="market-population" data-testid="market-population" data-funded={p.total} data-active={p.active10s} data-window-seconds={10} data-active60={p.active60s} data-per-pool={p.perPool} aria-label={tr(lang,'Популяция игрового рынка','Simulated market population')}>
   <div className="pop-kicker"><span><UsersRound size={15}/>{tr(lang,'ЖИВОЙ МИР NPC','LIVE NPC WORLD')}</span><small>{tr(lang,'Только вымышленная экономика · SIM','Fictional economy only · SIM')}</small></div>
   <div className="pop-stats">
      <div><span>{tr(lang,'Участники рынка','Market participants')}</span><strong>{number(p.total,lang,0)}</strong><small>{p.launchTotal!==undefined?<>{number(p.canonicalTotal??p.total-p.launchTotal,lang,0)} {tr(lang,'базовые','base')} + {number(p.launchTotal,lang,0)} {tr(lang,'новые пулы','launch pools')}</>:<>{number(p.perPool,lang,0)} {tr(lang,'на пул','per pool')}</>}</small></div>
      <div><span><Activity size={13}/>{tr(lang,'Торговали за 10с','Traded in 10s')}</span><strong>{number(p.active10s,lang,0)}</strong><small>{tr(lang,'Уникальные NPC','Unique NPCs')}</small></div>
      <div><span><Clock3 size={13}/>{tr(lang,'Торговали за 60с','Traded in 60s')}</span><strong>{number(p.active60s,lang,0)}</strong><small>{tr(lang,'Уникальные NPC','Unique NPCs')}</small></div>
   </div>
   <p>{tr(lang,'У каждого NPC свой игровой счёт и интересы. Активность означает хотя бы одну исполненную сделку за выбранное время, а не одновременную торговлю всей популяции.','Every NPC has an individual simulated account and interests. Activity means at least one executed swap during the window, not simultaneous trading by the entire population.')}</p>
 </section>;
}
