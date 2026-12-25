import {useEffect,useMemo,useRef,useState} from 'react';
import {Activity,ArrowRight,ArrowUpRight,CheckCheck,Clock3,FlaskConical,RadioTower,ShieldCheck} from 'lucide-react';
import {EPOCH,STUDIO_ATTENTION_COOLDOWN,STUDIO_MAX_ATTENTION,STUDIO_NEWS_DURATION} from '@engine';
import {market,submitStudio,useWorld} from './data';
import {DeliveryBadge} from './studio-delivery';
import {themeLabel} from './studio-labels';
import {moment,tr} from './shared';
import './scenario.css';

export default function PumpDesk({initialCoin='',openCoin,openNews}:{initialCoin?:string;openCoin:(id:string)=>void;openNews:(id:string)=>void}){
 const s=useWorld(x=>x.snapshot),p=useWorld(x=>x.progress),u=useWorld(x=>x.user),busy=useWorld(x=>x.busy);
 const lang=p.settings.language,t=(r:string,e:string)=>tr(lang,r,e),actor=u?.id||'guest';
 const [coinId,setCoinId]=useState(initialCoin),[confirm,setConfirm]=useState(false),[selected,setSelected]=useState(''),[error,setError]=useState('');
 const pending=useRef(false),attempt=useRef({key:'',id:''}),panel=useRef<HTMLElement>(null);
 useEffect(()=>{if(initialCoin){setCoinId(initialCoin);requestAnimationFrame(()=>panel.current?.scrollIntoView?.({block:'start'}));}},[initialCoin]);
 const history=p.studio?.attention??[],current=history.filter(x=>x.seed===s.seed),recent=[...current].sort((a,b)=>b.createdTick-a.createdTick);
 const last=recent[0],cooldown=last?Math.max(0,last.createdTick+STUDIO_ATTENTION_COOLDOWN-s.tick):0;
 const receipt=(selected?recent.find(x=>x.id===selected):undefined)??last;
 const news=receipt?market().newsById(receipt.id):null;
 const to=receipt?Math.min(EPOCH+receipt.createdTick+STUDIO_NEWS_DURATION+1,s.time+1):null;
 const rid=receipt?.id,rc=receipt?.coinId,rt=receipt?.createdTick;
 const swaps=useMemo(()=>{
   if(!rid||!rc||rt===undefined||to===null)return null;
   const linked=market().fills(rc,EPOCH+rt,to,50_000).filter(f=>f.studioNewsId===rid&&f.source==='npc');
   return {buys:linked.filter(f=>f.side==='buy').length,sells:linked.filter(f=>f.side==='sell').length};
 },[rid,rc,rt,to]); // canonical prints only
 const active=s.coins.filter(c=>c.listedAt<=s.time&&c.listedUntil>=s.time).sort((a,b)=>Number(b.creator==='player')-Number(a.creator==='player')||a.ticker.localeCompare(b.ticker));
 const choice=active.find(c=>c.id===coinId),can=!!choice&&!busy&&!cooldown&&history.length<STUDIO_MAX_ATTENTION;
 const run=async()=>{
   if(!can||!confirm||pending.current)return;
   pending.current=true;setError('');
   try{
    if(attempt.current.key!==coinId)attempt.current={key:coinId,id:crypto.randomUUID()};
    const result=await submitStudio({action:'pump',requestId:attempt.current.id,coinId},actor);
    if(result.id){setSelected(result.id);setConfirm(false);attempt.current={key:'',id:''};return;}
    const issue=(result.error||'').toUpperCase();
    setError(issue.includes('COOLDOWN')?t('Сценарий ещё на паузе. Дождитесь окончания таймера.','Scenario is cooling down. Wait until the timer ends.'):issue.includes('LIMIT')&&!issue.includes('RATE')?t('Лимит сохранённых сценариев достигнут.','Saved scenario limit reached.'):issue.includes('UNAVAILABLE')||issue.includes('NOT_FOUND')?t('Выберите активную монету.','Choose an active token.'):t('Сценарий не подтверждён. Повторите без изменения выбора.','Scenario not confirmed. Retry without changing the selection.'));
   }finally{pending.current=false;}
 };
 return <section ref={panel} className="st-scenario" aria-label={t('Памп (симуляция)','Pump (simulation)')}>
   <header><div><div className="st-scenario-kicker"><FlaskConical size={14}/> 03 / {t('МОДЕЛЬ РЫНКА','MARKET MODEL')}</div><h2>{t('Памп (симуляция)','Pump (simulation)')}</h2><p>{t('Запустите вымышленную волну внимания к монете. Все NPC вашей ветки увидят событие; их реальные игровые покупки и продажи определяет движок, а не кнопка.','Start a fictional attention wave. Every NPC in your market branch receives the event; actual simulated buys and sells are determined by the engine, not the button.')}</p></div><div className="st-scenario-limit"><ShieldCheck size={15}/><span>SIM · {history.length}/{STUDIO_MAX_ATTENTION}</span></div></header>
   <div className="st-scenario-grid">
     <div className="st-scenario-controls">
       <label>{t('Активная монета','Active token')}<select id="st-pump-coin" data-testid="studio-pump-coin" value={coinId} disabled={busy} onChange={e=>{setCoinId(e.target.value);setConfirm(false);setError('');attempt.current={key:'',id:''};}}><option value="">{t('Выберите монету','Select a token')}</option>{active.map(c=><option key={c.id} value={c.id}>{c.ticker} · {c.name}{c.creator==='player'?' · '+t('Ваша','Yours'):''}</option>)}</select></label>
       {choice&&<p className="st-scenario-topic">{t('Контекст NPC','NPC context')}: {themeLabel(choice.topic??choice.studioTheme??'classic',lang)}</p>}
       <div className="st-scenario-facts"><span><Clock3 size={14}/>{t('Окно внимания','Attention window')} <b>{STUDIO_NEWS_DURATION}s</b></span><span data-testid="studio-pump-cooldown" data-seconds={cooldown}><Activity size={14}/>{t('До следующего запуска','Next launch in')} <b>{cooldown}s</b></span></div>
       {confirm?<div className="st-scenario-confirm"><strong>{t('Запустить игровой сценарий для ','Run the game scenario for ')}{choice?.ticker}?</strong><small>{t('Никакой покупки или дохода не гарантировано. Сценарий остаётся в вашем мире SIM.','No purchase or profit is guaranteed. The scenario stays inside your SIM world.')}</small><div><button type="button" onClick={()=>setConfirm(false)}>{t('Отмена','Cancel')}</button><button type="button" className="st-pump-main" data-testid="studio-pump-confirm" disabled={!can} onClick={()=>void run()}>{t('Подтвердить сценарий','Confirm scenario')}<ArrowRight size={14}/></button></div></div>:<button type="button" className="st-pump-main" data-testid="studio-pump-start" disabled={!can} onClick={()=>setConfirm(true)}><RadioTower size={16}/>{t('Запустить памп SIM','Start SIM pump')}<ArrowRight size={14}/></button>}
       {error&&<p className="st-feedback error" role="alert">{error}</p>}
       <small className="st-scenario-hint">{t('Только учебная симуляция. Не инструкция по реальной торговле или продвижению.','Educational simulation only. Not real-world trading or promotion advice.')}</small>
     </div>
     <div className="st-scenario-log">
       <div className="st-scenario-kicker"><Activity size={14}/>{t('ПРОТОКОЛ СОБЫТИЯ','EVENT LOG')}</div>
       {receipt&&news?.delivery?<div data-testid="studio-pump-receipt" data-scenario-id={receipt.id} data-recipients={news.delivery.recipients} data-pools={news.delivery.pools} data-buys={swaps?.buys??0} data-sells={swaps?.sells??0}>
         <h3><CheckCheck size={15}/>{t('Игровая волна зарегистрирована','Scenario registered')}</h3>
         <small>{moment(news.time,lang)} UTC · {t('Личная ветка','Private branch')}</small>
         <DeliveryBadge news={news} lang={lang}/>
         <div className="st-wave-trades"><div><small>{t('Покупки NPC','NPC buys')}</small><strong className="positive">{swaps?.buys??0}</strong></div><div><small>{t('Продажи NPC','NPC sells')}</small><strong className="negative">{swaps?.sells??0}</strong></div><div><small>{t('Осталось внимания','Attention remaining')}</small><strong>{Math.max(0,receipt.createdTick+STUDIO_NEWS_DURATION-s.tick)}s</strong></div></div>
         <p>{t('Учитываются только фактические свопы целевой монеты, связанные с этой волной.','Only actual target-token swaps linked to this wave are counted.')}</p>
         <div className="st-scenario-links"><button type="button" onClick={()=>openCoin(receipt.coinId)}>{t('График','Chart')}<ArrowUpRight size={13}/></button><button type="button" onClick={()=>openNews(receipt.id)}>{t('Лента','News')}<ArrowUpRight size={13}/></button></div>
       </div>:<div className="st-scenario-empty"><RadioTower size={22}/><p>{t('После запуска здесь появятся фактические получатели, счётчик времени и сделки NPC.','After launch, see actual recipients, remaining time and NPC trades here.')}</p></div>}
       {recent.length>1&&<div className="st-scenario-history"><strong>{t('Прошлые сценарии','Previous scenarios')}</strong>{recent.map(a=><button type="button" key={a.id} aria-pressed={a.id===receipt?.id} onClick={()=>setSelected(a.id)}><span>{s.coins.find(c=>c.id===a.coinId)?.ticker??a.coinId.slice(0,12)}</span><time>{moment(EPOCH+a.createdTick,lang)} UTC</time></button>)}</div>}
     </div>
   </div>
 </section>;
}
