import {ArrowUpRight, RadioTower, Rocket} from 'lucide-react';
import type {MarketSnapshot} from '@engine';
import {STUDIO_NEWS_DURATION} from '@engine';
import {CoinAvatar} from './design/Visuals';
import {number,time,tr,type Lang} from './shared';
import './featured-launch.css';

/** Pinned launch announcements are separate from liquidity/volume/return ranks. */
export default function FeaturedLaunch({snapshot,lang,open,eligible}:{snapshot:MarketSnapshot;lang:Lang;open:(id:string)=>void;eligible?:ReadonlySet<string>}){
 const rows=snapshot.coins.filter(c=>c.creator==='player'&&c.featuredLaunch===true&&(!eligible||eligible.has(c.id))).sort((a,b)=>b.listedAt-a.listedAt||a.id.localeCompare(b.id));
 if(!rows.length)return null;
 const titles=new Map(snapshot.news.map(n=>[n.id,n]));
 return <section className="launch-feature" data-testid="featured-launch" aria-label={tr(lang,'Новые запуски студии','Featured launches')}>
   <header><span><Rocket size={15}/><strong>{tr(lang,'НОВЫЙ ЗАПУСК','FEATURED LAUNCH')}</strong></span><small>{tr(lang,'Закреплено на время запуска · не рейтинг','Pinned during launch · not a ranking')}</small></header>
   <div className="launch-items">{rows.map(c=>{
    const d=titles.get('launch:'+c.id)?.delivery,left=Math.max(0,c.listedAt+STUDIO_NEWS_DURATION-snapshot.time);
    return <button type="button" className="launch-item" key={c.id} data-featured-coin-id={c.id} data-launch-recipients={d?.recipients} data-launch-seconds={left} aria-label={tr(lang,'Открыть график ','Open chart for ')+c.ticker} onClick={()=>open(c.id)}>
       <CoinAvatar id={c.id} seed={c.avatarSeed} size={36}/>
       <div className="launch-token"><strong>{c.ticker}<i>{tr(lang,'Ваша монета','Your token')}</i></strong><small>{c.name}</small></div>
       {d&&<span className="launch-reach"><RadioTower size={13}/><span><b>{number(d.recipients,lang,0)} NPC</b><small>{tr(lang,'Получили запуск','Launch received')} · {time(d.at)}</small></span></span>}
       <span className="launch-time"><b>{left}s</b><small>{tr(lang,'до снятия','until unpinned')}</small></span><ArrowUpRight size={16}/>
    </button>;})}
   </div>
   <p>{tr(lang,'Запуск виден всем NPC личной симуляции. Это не гарантия сделок, роста цены или популярности.','Every NPC in your private simulation receives launch news. This does not guarantee trades, price growth or popularity.')}</p>
 </section>;
}
