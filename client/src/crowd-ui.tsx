import {useState} from 'react';
import { Activity, ArrowRight, Clock3, Mail, Users, Wallet } from 'lucide-react';
import { translateEngineText, type Coin, type MarketPrint, type NPC, type News } from '@engine';
import { BotAvatar } from './BotAvatar';
import { compact, moment, number, time, type Lang } from './shared';
import {kindLabel,themeLabel} from './studio-labels';
import TopicTag from './TopicTag';
import './studio.css';
import { priceText } from './chart-series';

const tr=(lang:Lang,ru:string,en:string)=>lang==='ru'?ru:en;
const stateLabels={watching:['Наблюдает','Watching'],holding:['Держит','Holding'],cooldown:['Пауза','Cooldown']} as const;
export function StateLabel({state,lang}:{state:NPC['state'];lang:Lang}) {
  const pair=stateLabels[state];
  return <span data-bot-state={state} className={'cp-bot-state cp-bot-'+state}>{pair?tr(lang,pair[0],pair[1]):state}</span>;
}
const ageLabel=(age:number,lang:Lang)=> age<60?`${age}${tr(lang,'с','s')}`:age<3600?`${Math.floor(age/60)}${tr(lang,'м','m')}`:`${Math.floor(age/3600)}${tr(lang,'ч','h')}`;
export function LiveMarketFlow({coin,at,live,lang,count,onBots}:{coin:Coin;at:number;live:boolean;lang:Lang;count:number;onBots:()=>void}){
  const b=coin.buys10s,s=coin.sells10s,total=b+s,ratio=total?b/total*100:0;
  const since=coin.lastTradeTime>=coin.listedAt?ageLabel(Math.max(0,at-coin.lastTradeTime),lang):'—';
  return <section className="cp-crowd-flow" data-testid="market-activity" data-swaps={total} data-buys={b} data-sells={s} data-volume={coin.volume10s} aria-label={tr(lang,'Свопы рынка за 10 секунд','Market swaps in 10 seconds')}>
    <div className="cp-flow-main"><div className="cp-flow-kicker"><Activity size={13}/>{live?tr(lang,'ЖИВОЙ ПОТОК SIM','LIVE SIM FLOW'):tr(lang,'СНИМОК АРХИВА','ARCHIVE SNAPSHOT')}</div><div className="cp-flow-number"><strong>{total}</strong><span>{tr(lang,'свопов / 10с','swaps / 10s')}</span></div></div>
    <div className="cp-flow-balance"><div><span className="positive">{tr(lang,'Покупки','Buys')} <b>{b}</b></span><span className="negative"><b>{s}</b> {tr(lang,'Продажи','Sells')}</span></div><i className={total?'has-swaps':'none'}><i style={{width:ratio+'%'}}/></i></div>
    <div className="cp-flow-volume"><small>{tr(lang,'Объём / 10с','Volume / 10s')}</small><strong>{compact(coin.volume10s,lang)} <em>SIM</em></strong><small><Clock3 size={10}/> {tr(lang,'Последний','Last')} · {since}</small></div>
    <button type="button" className="cp-flow-bots" data-testid="open-bot-roster" onClick={onBots}><Users size={15}/><span><b>{count}</b> {tr(lang,'NPC-трейдера','NPC traders')}</span><ArrowRight size={13}/></button>
  </section>;
}
export function BotIdentity({actor,lang,size=28}:{actor:NPC;lang:Lang;size?:number}){
  return <div className="cp-bot-identity"><BotAvatar seed={actor.avatarSeed} size={size}/><div><strong lang={actor.theme==='cn'?'zh-Hans':undefined}>{actor.name}</strong><small>{actor.theme==='cn'&&<span className="cp-bot-language" lang="zh-Hans">中文 · </span>}{translateEngineText(actor.role,lang)}</small></div></div>;
}
export function BotProfile({actor,lang,fills,at,close,newsById,openNews}:{actor:NPC;lang:Lang;fills:readonly MarketPrint[];at:number;close:()=>void;newsById?:(id:string)=>News|null;openNews?:(id:string)=>void}){
  const inbox=(actor.awareNews??[]).slice().sort((a,b)=>b.time-a.time||a.id.localeCompare(b.id));
  const [expanded,setExpanded]=useState(false);
  const recent=fills.filter(f=>f.source==='npc'&&f.npcId===actor.id).slice(0,5);
  return <section className="cp-bot-profile" data-testid="bot-profile" data-bot-id={actor.id} data-bot-language={actor.theme==='cn'?'zh':undefined} data-bot-state={actor.state} data-token-holdings={actor.tokens} data-cash={actor.cash} data-cost-basis={actor.costBasis} data-buys={actor.buys} data-sells={actor.sells}>
    <header><BotIdentity actor={actor} lang={lang} size={46}/><div className="cp-bot-header-tags"><span className="cp-npc-badge">NPC · SIM</span>{actor.theme==='cn'&&<span className="cp-npc-badge cp-bot-language" aria-label={tr(lang,'Китайскоязычный вымышленный NPC','Fictional Chinese-speaking NPC')} lang="zh-Hans">中文</span>}<StateLabel state={actor.state} lang={lang}/></div><button type="button" className="cp-bot-close" onClick={close} aria-label={tr(lang,'Все участники','All participants')}>×</button></header>
    <div className="cp-bot-base-label">{tr(lang,'БАЗОВЫЙ СЧЁТ NPC · ОБЩАЯ МОДЕЛЬ','BASE NPC ACCOUNT · SHARED MODEL')}</div>
    <div className="cp-bot-stats">
      <div><small><Wallet size={11}/> {tr(lang,'Баланс','Cash balance')}</small><strong>{compact(actor.cash,lang)} SIM</strong></div>
      <div><small>{tr(lang,'Токены','Token holdings')}</small><strong>{compact(actor.tokens,lang)}</strong><small>{tr(lang,'Себестоимость','Cost basis')}: {compact(actor.costBasis,lang)} SIM</small></div>
      <div><small>{tr(lang,'Сделки','Lifetime swaps')}</small><strong><span className="positive">{actor.buys} B</span><span className="negative">{actor.sells} S</span></strong></div>
      <div><small>{tr(lang,'Доля предложения','Supply share')}</small><strong>{number(actor.sharePct,lang,4)}%</strong></div>
    </div>
    <div className="cp-bot-profile-caption"><Clock3 size={12}/>{tr(lang,'Последняя сделка NPC','Last NPC swap')} · {actor.lastTradeTime===null?'—':moment(actor.lastTradeTime,lang)}{actor.lastTradeTime===null?'':` (${ageLabel(Math.max(0,at-actor.lastTradeTime),lang)})`}</div>
    {recent.length>0&&<div className="cp-bot-recent"><span>{tr(lang,'Последние сделки · ваша ветка','Recent swaps · your market branch')}</span>{recent.map(f=><div key={f.id}><time>{time(f.time)}</time><b className={f.side==='buy'?'positive':'negative'}>{f.side==='buy'?tr(lang,'Покупка','Buy'):tr(lang,'Продажа','Sell')}</b><span>{priceText(f.notional)} SIM</span><span title={tr(lang,'Кол-во токенов','Token quantity')}>{compact(f.quantity,lang)}</span></div>)}</div>}
    {actor.interests&&actor.interests.length>0&&<div className="st-interest-list" data-testid="bot-interests"><header><Activity size={13}/>{tr(lang,'Интересы вымышленного NPC','Fictional NPC interests')}</header>{actor.interests.map(interest=><span className="st-context-tag" data-interest={interest} key={interest}>{themeLabel(interest,lang)}</span>)}<p>{tr(lang,'Темы влияют на внимание участника в модели. Совпадение интереса не гарантирует сделку.','Topics affect the participant’s simulated attention. A matching interest does not guarantee a trade.')}</p></div>}
    {inbox.length>0&&<section className="st-npc-inbox" data-testid="bot-news-inbox" data-count={inbox.length}><header><Mail size={14}/><strong>{tr(lang,'Лента полученных новостей','Received news')}</strong><b>{inbox.length}</b></header>
      {(expanded?inbox:inbox.slice(0,5)).map(receipt=>{
        const item=newsById?.(receipt.id);return <button key={receipt.id} type="button" disabled={!item||!openNews} data-aware-news-id={receipt.id} data-seen-at={receipt.time} onClick={()=>openNews?.(receipt.id)}><div><strong>{item?.title??tr(lang,'Игровое сообщение','In-game dispatch')}</strong>{item?.topic&&<TopicTag topic={item.topic} lang={lang} news/>}{item?.scenarioKind==='interest-wave'&&<small>{tr(lang,'Памп SIM','SIM pump')}</small>}{item?.studioKind&&<small>{kindLabel(item.studioKind,lang)} · SIM</small>}</div><span>{tr(lang,'Получено','Seen')}<time>{moment(receipt.time,lang)} UTC</time></span><ArrowRight size={13}/></button>;
      })}
      {inbox.length>5&&<button type="button" className="st-inbox-more" onClick={()=>setExpanded(v=>!v)}>{expanded?tr(lang,'Свернуть','Show less'):tr(lang,'Показать все','Show all')}</button>}
      <p>{tr(lang,'Получение новости не означает, что NPC совершил сделку или поверил сообщению.','Receiving a dispatch does not mean an NPC traded or believed it.')}</p>
    </section>}
    <p>{tr(lang,'Вымышленный трейдер. Баланс и позиция относятся к общей модели NPC; личный торговый поток изменяет только вашу ветку рынка. Это не торговый сигнал.','Fictional trader. Balance and holdings belong to the shared NPC model; personal swaps affect your market branch only. Not a trading signal.')}</p>
  </section>;
}
export function BotRoster({actors,holding,lang,select}:{actors:readonly NPC[];holding:boolean;lang:Lang;select:(n:NPC)=>void}){
  const list=[...actors].sort((a,b)=>holding?b.tokens-a.tokens:(b.buys+b.sells)-(a.buys+a.sells)||b.tokens-a.tokens);
  const [offset,setOffset]=useState(0),limit=24, pages=Math.max(1,Math.ceil(list.length/limit)),page=Math.min(offset,pages-1);
  return <div className="cp-bot-roster" data-testid="bot-roster" data-total={list.length}>
    <div className="cp-bot-roster-head"><span><Users size={14}/>{tr(lang,'ВЫМЫШЛЕННЫЕ ТРЕЙДЕРЫ','FICTIONAL TRADERS')} · {list.length}</span><small>{holding?tr(lang,'Базовые позиции','Base holdings'):tr(lang,'Базовые сделки','Base swaps')}</small></div>
    {list.slice(page*limit,(page+1)*limit).map(n=><button type="button" key={n.id} data-bot-id={n.id} data-aware-count={n.awareNews?.length??0} data-bot-language={n.theme==='cn'?'zh':undefined} data-bot-state={n.state} className="cp-bot-row" onClick={()=>select(n)}>
      <BotIdentity actor={n} lang={lang}/><StateLabel state={n.state} lang={lang}/><span className="cp-bot-row-balance"><strong>{holding?`${number(n.sharePct,lang,4)}%`:n.buys+n.sells}</strong><small>{holding?`${compact(n.tokens,lang)} ${tr(lang,'токенов','tokens')}`:tr(lang,'свопов','swaps')}</small></span><ArrowRight size={13}/>
    </button>)}
    {pages>1&&<div className="st-roster-pages"><button type="button" disabled={page===0} onClick={()=>setOffset(page-1)}>{tr(lang,'Назад','Previous')}</button><span>{page+1} / {pages}</span><button type="button" disabled={page===pages-1} onClick={()=>setOffset(page+1)}>{tr(lang,'Далее','Next')}</button></div>}
  </div>;
}
