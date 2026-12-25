import {useMemo,useState} from 'react';
import { Activity, Brain, ArrowRight, Clock3, Goal, Mail, Search, Users, Wallet } from 'lucide-react';
import { translateEngineText, type Coin, type MarketPrint, type NPC, type News } from '@engine';
import { BotAvatar } from './BotAvatar';
import { compact, moment, number, time, type Lang } from './shared';
import {kindLabel,themeLabel} from './studio-labels';
import TopicTag from './TopicTag';
import ContextBadges from './ContextBadges';
import './context.css';
import './studio.css';
import './population.css';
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
  return <section className="cp-crowd-flow" data-testid="market-activity" data-swaps={total} data-buys={b} data-sells={s} data-volume={coin.volume10s} data-npc-count={coin.npcCount??count} data-npc-active={coin.npcActive10s} data-npc-active60={coin.npcActive60s} aria-label={tr(lang,'Свопы рынка за 10 секунд','Market swaps in 10 seconds')}>
    <div className="cp-flow-main"><div className="cp-flow-kicker"><Activity size={13}/>{live?tr(lang,'ЖИВОЙ ПОТОК SIM','LIVE SIM FLOW'):tr(lang,'СНИМОК АРХИВА','ARCHIVE SNAPSHOT')}</div><div className="cp-flow-number"><strong>{total}</strong><span>{tr(lang,'свопов / 10с','swaps / 10s')}</span></div></div>
    <div className="cp-flow-balance"><div><span className="positive">{tr(lang,'Покупки','Buys')} <b>{b}</b></span><span className="negative"><b>{s}</b> {tr(lang,'Продажи','Sells')}</span></div><i className={total?'has-swaps':'none'}><i style={{width:ratio+'%'}}/></i></div>
    <div className="cp-flow-volume"><small>{tr(lang,'Объём / 10с','Volume / 10s')}</small><strong>{compact(coin.volume10s,lang)} <em>SIM</em></strong><small><Clock3 size={10}/> {tr(lang,'Последний','Last')} · {since}</small></div>
    <button type="button" className="cp-flow-bots" data-testid="open-bot-roster" onClick={onBots}><Users size={15}/><span><b>{coin.npcCount??count}</b> {tr(lang,'NPC','NPCs')}{coin.npcActive10s!==undefined&&<small className="pop-active-pill">{coin.npcActive10s} {tr(lang,'торговали / 10с','traded / 10s')}</small>}</span><ArrowRight size={13}/></button>
  </section>;
}
export function BotIdentity({actor,lang,size=28}:{actor:NPC;lang:Lang;size?:number}){
  return <div className="cp-bot-identity"><BotAvatar seed={actor.avatarSeed} size={size}/><div><strong lang={actor.theme==='cn'?'zh-Hans':undefined}>{actor.name}</strong><small>{actor.theme==='cn'&&<span className="cp-bot-language" lang="zh-Hans">中文 · </span>}{translateEngineText(actor.role,lang)}</small></div></div>;
}
export function BotProfile({actor,lang,fills,at,close,newsById,openNews}:{actor:NPC;lang:Lang;fills:readonly MarketPrint[];at:number;close:()=>void;newsById?:(id:string)=>News|null;openNews?:(id:string)=>void}){
  const inbox=useMemo(()=>(actor.awareNews??[]).slice().reverse().sort((a,b)=>b.time-a.time),[actor.awareNews]);
  const [inboxOffset,setInboxOffset]=useState(0),inboxRows=12,inboxPages=Math.max(1,Math.ceil(inbox.length/inboxRows)),inboxPage=Math.min(inboxOffset,inboxPages-1);
  const recent=fills.filter(f=>f.source==='npc'&&f.npcId===actor.id).slice(0,5);
  return <section className="cp-bot-profile" data-testid="bot-profile" data-bot-id={actor.id} data-bot-language={actor.theme==='cn'?'zh':undefined} data-bot-state={actor.state} data-goal={actor.profile?.goal} data-style={actor.profile?.style} data-risk={actor.profile?.risk} data-token-holdings={actor.tokens} data-cash={actor.cash} data-cost-basis={actor.costBasis} data-buys={actor.buys} data-sells={actor.sells}>
    <header><BotIdentity actor={actor} lang={lang} size={46}/><div className="cp-bot-header-tags"><span className="cp-npc-badge">NPC · SIM</span>{actor.theme==='cn'&&<span className="cp-npc-badge cp-bot-language" aria-label={tr(lang,'Китайскоязычный вымышленный NPC','Fictional Chinese-speaking NPC')} lang="zh-Hans">中文</span>}<StateLabel state={actor.state} lang={lang}/></div><button type="button" className="cp-bot-close" onClick={close} aria-label={tr(lang,'Все участники','All participants')}>×</button></header>
    <div className="cp-bot-base-label">{tr(lang,'БАЗОВЫЙ СЧЁТ NPC · ОБЩАЯ МОДЕЛЬ','BASE NPC ACCOUNT · SHARED MODEL')}</div>
    <div className="cp-bot-stats">
      <div><small><Wallet size={11}/> {tr(lang,'Баланс','Cash balance')}</small><strong>{compact(actor.cash,lang)} SIM</strong></div>
      <div><small>{tr(lang,'Токены','Token holdings')}</small><strong>{compact(actor.tokens,lang)}</strong><small>{tr(lang,'Себестоимость','Cost basis')}: {compact(actor.costBasis,lang)} SIM</small></div>
      <div><small>{tr(lang,'Сделки','Lifetime swaps')}</small><strong><span className="positive">{actor.buys} B</span><span className="negative">{actor.sells} S</span></strong></div>
      <div><small>{tr(lang,'Доля предложения','Supply share')}</small><strong>{number(actor.sharePct,lang,4)}%</strong></div>
    </div>
    {actor.profile&&<section className="cp-bot-objectives" data-testid="bot-objectives" data-goal={actor.profile.goal} data-style={actor.profile.style} data-risk={actor.profile.risk}><header><Goal size={14}/>{tr(lang,'ИНДИВИДУАЛЬНАЯ МОДЕЛЬ NPC','INDIVIDUAL NPC MODEL')}</header>
      <div><small>{tr(lang,'Цель','Objective')}</small><strong>{translateEngineText(actor.profile.goal,lang)}</strong></div>
      <div><small>{tr(lang,'Стиль','Style')}</small><strong>{translateEngineText(actor.profile.style,lang)}</strong></div>
      <div><small>{tr(lang,'Отношение к риску','Risk appetite')}</small><strong>{number(actor.profile.risk,lang,0)} / 100</strong></div>
      {actor.memory&&<><div><small>{tr(lang,'Сделок в памяти','Observed fills')}</small><strong>{number(actor.memory.trades,lang,0)}</strong></div><div><small>{tr(lang,'Последнее действие','Last action')}</small><strong>{actor.memory.lastSide==='buy'?tr(lang,'Покупка','Buy'):actor.memory.lastSide==='sell'?tr(lang,'Продажа','Sell'):'—'}</strong></div><div><small>{tr(lang,'Последняя цена SIM','Last SIM mark')}</small><strong>{actor.memory.lastMark===null?'—':priceText(actor.memory.lastMark)}</strong></div>{actor.memory.realized!==undefined&&<div data-testid="bot-realized-sim" data-realized={actor.memory.realized}><small>{tr(lang,'Закрытый результат SIM','Realized SIM P&L')}</small><strong className={actor.memory.realized>=0?'positive':'negative'}>{actor.memory.realized>0?'+':''}{number(actor.memory.realized,lang,2)} SIM</strong></div>}</>}
      <p>{tr(lang,'Цель и риск относятся только к поведению этого виртуального NPC. Это не торговая рекомендация.','The objective and risk describe this virtual actor only. Not a trading recommendation.')}</p>
    </section>}
    <div className="cp-bot-profile-caption"><Clock3 size={12}/>{tr(lang,'Последняя сделка NPC','Last NPC swap')} · {actor.lastTradeTime===null?'—':moment(actor.lastTradeTime,lang)}{actor.lastTradeTime===null?'':` (${ageLabel(Math.max(0,at-actor.lastTradeTime),lang)})`}</div>
    {recent.length>0&&<div className="cp-bot-recent"><span>{tr(lang,'Последние сделки · ваша ветка','Recent swaps · your market branch')}</span>{recent.map(f=><div key={f.id}><time>{time(f.time)}</time><b className={f.side==='buy'?'positive':'negative'}>{f.side==='buy'?tr(lang,'Покупка','Buy'):tr(lang,'Продажа','Sell')}</b><span>{priceText(f.notional)} SIM</span><span title={tr(lang,'Кол-во токенов','Token quantity')}>{compact(f.quantity,lang)}</span></div>)}</div>}
    {actor.psychology&&<section className="cp-npc-analysis" data-testid="bot-emotion" data-emotion={actor.psychology.emotion} data-experience={actor.psychology.experience} data-fomo={actor.psychology.fomo} data-fear={actor.psychology.fear} data-conviction={actor.psychology.conviction} data-decisions={actor.psychology.decisions}>
      <header><Brain size={15}/>{tr(lang,'ПОВЕДЕНИЕ NPC · SIM','NPC BEHAVIOR · SIM')}</header><div className="cp-analysis-meters">
       <div><small>{tr(lang,'Эмоция','Emotion')}</small><strong>{({calm:tr(lang,'Спокоен','Calm'),curious:tr(lang,'Заинтересован','Curious'),fearful:tr(lang,'Тревожен','Fearful'),excited:tr(lang,'Возбуждён','Excited'),cautious:tr(lang,'Осторожен','Cautious')})[actor.psychology.emotion]}</strong></div>
       <div><small>{tr(lang,'Опыт','Experience')}</small><strong>{number(actor.psychology.experience,lang,0)} / 100</strong></div>
       <div><small>{tr(lang,'Решения (сделки)','Decisions (fills)')}</small><strong>{number(actor.psychology.decisions,lang,0)}</strong></div>
       <div><small>FOMO</small><strong>{number(actor.psychology.fomo,lang,0)} / 100</strong></div>
       <div><small>{tr(lang,'Тревога','Fear')}</small><strong>{number(actor.psychology.fear,lang,0)} / 100</strong></div>
       <div><small>{tr(lang,'Убеждённость','Conviction')}</small><strong>{number(actor.psychology.conviction,lang,0)} / 100</strong></div>
      </div><p>{tr(lang,'Это параметры виртуального участника из модели и его истории сделок, не реальные человеческие эмоции или торговая рекомендация.','These are simulated actor parameters and fill history, not real human emotions or trading advice.')}</p>
    </section>}
    {actor.analysis&&<section className="cp-npc-analysis" data-testid="bot-analysis" data-stance={actor.analysis.stance} data-risk-perception={actor.analysis.riskPerception} data-confidence={actor.analysis.confidence} data-as-of={actor.analysis.asOf}>
      <header><Brain size={15}/>{tr(lang,'АНАЛИЗ NPC · SIM','NPC ANALYSIS · SIM')}</header><div className="cp-analysis-meters">
       <div><small>{tr(lang,'Оценка риска','Perceived risk')}</small><strong>{number(actor.analysis.riskPerception,lang,0)} / 100</strong></div>
       <div><small>{tr(lang,'Уверенность','Confidence')}</small><strong>{number(actor.analysis.confidence,lang,0)} / 100</strong></div>
       <div><small>{tr(lang,'Позиция','Stance')}</small><strong>{actor.analysis.stance==='cautious'?tr(lang,'Осторожность','Cautious'):actor.analysis.stance==='curious'?tr(lang,'Интерес','Curious'):tr(lang,'Наблюдение','Observing')}</strong></div>
      </div>
      {!!actor.profile?.expertise?.length&&<div className="cp-npc-expertise"><small>{tr(lang,'Области игрового анализа','Simulated expertise')}</small>{actor.profile.expertise.map(topic=><span className="st-context-tag" data-expertise={topic} key={topic}>{themeLabel(topic,lang)}</span>)}</div>}
      <ul>{actor.analysis.evidence.map((entry,i)=><li data-analysis-evidence={entry} key={entry+'-'+i}>{translateEngineText(entry,lang)}</li>)}</ul><small>{moment(actor.analysis.asOf,lang)} UTC</small>
      <p>{tr(lang,'Оценка вычислена по признакам вымышленного рынка. Это не заявление о реальных людях, странах или событиях и не обещание дохода.','Assessment uses fictional market evidence. It is not a claim about real people, countries or events and not a promise of profit.')}</p>
    </section>}
    {actor.interests&&actor.interests.length>0&&<div className="st-interest-list" data-testid="bot-interests"><header><Activity size={13}/>{tr(lang,'Интересы вымышленного NPC','Fictional NPC interests')}</header>{actor.interests.map(interest=><span className="st-context-tag" data-interest={interest} key={interest}>{themeLabel(interest,lang)}</span>)}<p>{tr(lang,'Темы влияют на внимание участника в модели. Совпадение интереса не гарантирует сделку.','Topics affect the participant’s simulated attention. A matching interest does not guarantee a trade.')}</p></div>}
    {inbox.length>0&&<section className="st-npc-inbox" data-testid="bot-news-inbox" data-count={inbox.length}><header><Mail size={14}/><strong>{tr(lang,'Лента полученных новостей','Received news')}</strong><b>{inbox.length}</b></header>
      {inbox.slice(inboxPage*inboxRows,(inboxPage+1)*inboxRows).map(receipt=>{
        const item=newsById?.(receipt.id);return <button key={receipt.id} type="button" disabled={!item||!openNews} data-aware-news-id={receipt.id} data-seen-at={receipt.time} onClick={()=>openNews?.(receipt.id)}><div><strong>{item?.title??tr(lang,'Игровое сообщение','In-game dispatch')}</strong>{item?.topic&&<TopicTag topic={item.topic} lang={lang} news/>}{item?.context&&<ContextBadges context={item.context} lang={lang}/>}{item?.scenarioKind&&<small>{item.scenarioKind==='risk-wave'?tr(lang,'Дамп SIM','SIM dump'):tr(lang,'Памп SIM','SIM pump')}</small>}{item?.studioKind&&<small>{kindLabel(item.studioKind,lang)} · SIM</small>}</div><span>{tr(lang,'Получено','Seen')}<time>{moment(receipt.time,lang)} UTC</time></span><ArrowRight size={13}/></button>;
      })}
      {inboxPages>1&&<div className="st-roster-pages"><button type="button" data-testid="bot-inbox-prev" disabled={inboxPage===0} onClick={()=>setInboxOffset(inboxPage-1)}>{tr(lang,'Назад','Previous')}</button><span>{inboxPage+1} / {inboxPages}</span><button type="button" data-testid="bot-inbox-next" disabled={inboxPage===inboxPages-1} onClick={()=>setInboxOffset(inboxPage+1)}>{tr(lang,'Далее','Next')}</button></div>}
      <p>{tr(lang,'Получение новости не означает, что NPC совершил сделку или поверил сообщению.','Receiving a dispatch does not mean an NPC traded or believed it.')}</p>
    </section>}
    <p>{tr(lang,'Вымышленный трейдер. Баланс и позиция относятся к общей модели NPC; личный торговый поток изменяет только вашу ветку рынка. Это не торговый сигнал.','Fictional trader. Balance and holdings belong to the shared NPC model; personal swaps affect your market branch only. Not a trading signal.')}</p>
  </section>;
}
export function BotRoster({actors,holding,lang,select}:{actors:readonly NPC[];holding:boolean;lang:Lang;select:(n:NPC)=>void}){
  const [offset,setOffset]=useState(0),[q,setQ]=useState(''),[goal,setGoal]=useState('all'),limit=24;
  const goals=useMemo(()=>[...new Set(actors.flatMap(a=>a.profile?[a.profile.goal]:[]))].sort(),[actors]);
  const list=useMemo(()=>{
    const text=q.trim().toLocaleLowerCase();
    return actors.filter(a=>(goal==='all'||a.profile?.goal===goal)&&(!text||[a.name,a.id,a.role,a.profile?.goal??'',a.profile?.style??'',translateEngineText(a.role,lang),translateEngineText(a.profile?.goal??'',lang),translateEngineText(a.profile?.style??'',lang)].some(v=>v.toLocaleLowerCase().includes(text))))
       .sort((a,b)=>(holding?b.tokens-a.tokens:(b.buys+b.sells)-(a.buys+a.sells)||b.tokens-a.tokens)||a.id.localeCompare(b.id));
  },[actors,holding,lang,q,goal]);
  const pages=Math.max(1,Math.ceil(list.length/limit)),page=Math.min(offset,pages-1);
  return <div className="cp-bot-roster" data-testid="bot-roster" data-total={actors.length} data-filtered={list.length} data-page={page+1} data-pages={pages}>
    <div className="cp-bot-roster-head"><span><Users size={14}/>{tr(lang,'ВЫМЫШЛЕННЫЕ ТРЕЙДЕРЫ','FICTIONAL TRADERS')} · {actors.length}</span><small>{holding?tr(lang,'Базовые позиции','Base holdings'):tr(lang,'Базовые сделки','Base swaps')}</small></div>
    <div className="cp-bot-search"><label><Search size={13}/><input data-testid="bot-roster-search" aria-label={tr(lang,'Поиск NPC','Search NPCs')} placeholder={tr(lang,'Имя, роль, цель…','Name, role, goal…')} value={q} maxLength={100} onChange={e=>{setQ(e.target.value);setOffset(0);}}/></label>{goals.length>0&&<label><Goal size={13}/><select data-testid="bot-roster-goal" aria-label={tr(lang,'Цель NPC','NPC objective')} value={goal} onChange={e=>{setGoal(e.target.value);setOffset(0);}}><option value="all">{tr(lang,'Все цели','All objectives')}</option>{goals.map(v=><option key={v} value={v}>{translateEngineText(v,lang)}</option>)}</select></label>}</div>
    {list.slice(page*limit,(page+1)*limit).map(n=><button type="button" key={n.id} data-bot-id={n.id} data-aware-count={n.awareNews?.length??0} data-bot-language={n.theme==='cn'?'zh':undefined} data-bot-state={n.state} data-goal={n.profile?.goal} className="cp-bot-row" onClick={()=>select(n)}>
      <div style={{minWidth:0}}><BotIdentity actor={n} lang={lang}/>{n.profile&&<span className="cp-bot-row-goal">{translateEngineText(n.profile.goal,lang)}</span>}</div><StateLabel state={n.state} lang={lang}/><span className="cp-bot-row-balance"><strong>{holding?`${number(n.sharePct,lang,4)}%`:n.buys+n.sells}</strong><small>{holding?`${compact(n.tokens,lang)} ${tr(lang,'токенов','tokens')}`:tr(lang,'свопов','swaps')}</small></span><ArrowRight size={13}/>
    </button>)}
    {list.length===0&&<p className="empty-state">{tr(lang,'Нет NPC по выбранному фильтру.','No NPCs match this filter.')}</p>}
    <div className="st-roster-pages"><button type="button" data-testid="bot-roster-prev" disabled={page===0} onClick={()=>setOffset(page-1)}>{tr(lang,'Назад','Previous')}</button><span>{page+1} / {pages} · {list.length}</span><button type="button" data-testid="bot-roster-next" disabled={page===pages-1} onClick={()=>setOffset(page+1)}>{tr(lang,'Далее','Next')}</button></div>
  </div>;
}
