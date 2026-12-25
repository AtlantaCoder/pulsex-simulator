import {useEffect,useMemo,useRef,useState} from 'react';
import {Activity,ArrowRight,ArrowUpRight,CheckCheck,Clock3,FlaskConical,RadioTower,ShieldCheck,TrendingDown,TrendingUp} from 'lucide-react';
import {EPOCH,STUDIO_NEWS_DURATION,STUDIO_STRENGTHS,STUDIO_WAVE_DURATIONS} from '@engine';
import {market,submitStudio,useWorld} from './data';
import {DeliveryBadge} from './studio-delivery';
import ContextBadges from './ContextBadges';
import {themeLabel} from './studio-labels';
import {moment,tr} from './shared';
import {stressLabel,stressRange,waveDuration,scenarioStats,observedLabel,type StressLevel,type StressDuration} from './stress-ui';
import './scenario.css';

export default function PumpDesk({initialCoin='',initialKind='pump',openCoin,openNews}:{initialCoin?:string;initialKind?:'pump'|'dump';openCoin:(id:string)=>void;openNews:(id:string)=>void}){
 const s=useWorld(x=>x.snapshot),p=useWorld(x=>x.progress),u=useWorld(x=>x.user),busy=useWorld(x=>x.busy),status=useWorld(x=>x.status);
 const lang=p.settings.language,t=(r:string,e:string)=>tr(lang,r,e),actor=u?.id||'guest';
 const [mode,setMode]=useState<'pump'|'dump'>(initialKind),dump=mode==='dump',testKey='studio-'+mode;
 const [strength,setStrength]=useState<StressLevel>('normal'),[duration,setDuration]=useState<StressDuration>(90);
 const [coinId,setCoinId]=useState(initialCoin),[confirm,setConfirm]=useState(false),[selected,setSelected]=useState(''),[error,setError]=useState(''),[historyPage,setHistoryPage]=useState(0);
 const pending=useRef(false),attempt=useRef({key:'',id:''}),panel=useRef<HTMLElement>(null);
 const chooseMode=(kind:'pump'|'dump')=>{if(pending.current||busy)return;setMode(kind);setConfirm(false);setError('');setSelected('');attempt.current={key:'',id:''};};
 useEffect(()=>{if(initialCoin){setCoinId(initialCoin);setMode(initialKind);setConfirm(false);requestAnimationFrame(()=>panel.current?.scrollIntoView?.({block:'start'}));}},[initialCoin,initialKind]);
 const history=p.studio?.attention??[],recent=useMemo(()=>history.filter(x=>x.seed===s.seed).reverse().sort((a,b)=>b.createdTick-a.createdTick),[history,s.seed]);
 const historyRows=12,historyPages=Math.max(1,Math.ceil(recent.length/historyRows)),page=Math.min(historyPage,historyPages-1);
 // The ledger is append-only. A later receipt wins ties at the same SIM tick.
 const selectedIndex=selected?recent.findIndex(x=>x.id===selected):-1;
 const receiptIndex=selectedIndex<0?recent.findIndex(x=>(x.kind==='dump'?'dump':'pump')===mode):selectedIndex;
 const receipt=recent[receiptIndex];
 const receiptKind=receipt?.kind==='dump'?'dump':'pump';
 const news=receipt?market().newsById(receipt.id):null;
 const receiptDuration=receipt?waveDuration(receipt):STUDIO_NEWS_DURATION,receiptStrength=receipt?.strength??'normal';
 // A wave on another coin is independent. A replacement on the same coin
 // ends this wave at that tick, even if the new wave is shorter than this one.
 const nextOnCoin=useMemo(()=>{for(let i=receiptIndex-1;i>=0;i--)if(recent[i].coinId===receipt.coinId)return recent[i];},[receiptIndex,receipt,recent]);
 const ends=receipt?Math.min(receipt.createdTick+receiptDuration,nextOnCoin?.createdTick??Infinity):0;
 const replaced=!!receipt&&!!nextOnCoin&&ends===nextOnCoin.createdTick&&ends<receipt.createdTick+receiptDuration&&s.tick>=ends;
 const to=receipt?Math.min(EPOCH+ends+1,s.time+1):null;
 const rid=receipt?.id,rc=receipt?.coinId,rt=receipt?.createdTick;
 const swaps=useMemo(()=>{
   if(!rid||!rc||rt===undefined||to===null)return null;
   return scenarioStats(market(),rc,rid,EPOCH+rt,to);
 },[rid,rc,rt,to]); // canonical prints only
 const active=s.coins.filter(c=>c.listedAt<=s.time&&c.listedUntil>=s.time).sort((a,b)=>Number(b.creator==='player')-Number(a.creator==='player')||a.ticker.localeCompare(b.ticker));
 const choice=active.find(c=>c.id===coinId);
 const reason=busy?'busy':u&&status!=='live'?'offline':!choice?'no-coin':'ready',can=reason==='ready';
 const readiness=reason==='busy'?t('Сохраняем действие…','Saving…'):reason==='offline'?t('Для аккаунта нужно соединение с сервером.','Reconnect to run an account scenario.'):reason==='no-coin'?t('Выберите активную монету.','Select an active token.'):t('Готово к запуску','Ready to launch');
 const run=async()=>{
   if(!can||!confirm||pending.current)return;
   pending.current=true;setError('');
   try{
    const key=mode+'|'+coinId+'|'+strength+'|'+duration;if(attempt.current.key!==key)attempt.current={key,id:crypto.randomUUID()};
    const result=await submitStudio({action:mode,requestId:attempt.current.id,coinId,strength,duration},actor);
    if(result.id){setSelected(result.id);setHistoryPage(0);setConfirm(false);attempt.current={key:'',id:''};return;}
    const issue=(result.error||'').toUpperCase();
    setError((issue==='STORAGE_FULL'||issue==='STUDIO_STORAGE_FULL')?t('Хранилище истории заполнено. Новый сценарий не сохранён, предыдущие записи не удалены.','History storage is full. This scenario was not saved; previous records were kept.'):issue==='NO_STORAGE'||issue==='BAD_STATE'?t('Не удалось сохранить сценарий на этом устройстве. Проверьте доступ к хранилищу браузера.','Could not save this scenario on this device. Check browser storage access.'):issue.includes('UNAVAILABLE')||issue.includes('NOT_FOUND')?t('Выберите активную монету.','Choose an active token.'):t('Сценарий не подтверждён. Повторите без изменения выбора.','Scenario not confirmed. Retry without changing the selection.'));
   }finally{pending.current=false;}
 };
 return <section ref={panel} className={"st-scenario "+(dump?"st-scenario-dump":"")} aria-label={dump?t('Дамп (симуляция)','Dump (simulation)'):t('Памп (симуляция)','Pump (simulation)')}>
   <header><div><div className="st-scenario-kicker"><FlaskConical size={14}/> 03 / {t('МОДЕЛЬ РЫНКА','MARKET MODEL')}</div><h2>{dump?t('Дамп (симуляция)','Dump (simulation)'):t('Памп (симуляция)','Pump (simulation)')}</h2><p>{dump?t('Проверьте реакцию NPC на вымышленное ухудшение доверия. Это учебный сценарий риска: движок сам моделирует покупки, продажи и изменение цены.','Study how NPCs respond to a fictional confidence shock. This is a risk-learning scenario: the engine models buys, sells and price changes.'):t('Запустите вымышленную волну внимания к монете. Все NPC вашей ветки увидят событие; их реальные игровые покупки и продажи определяет движок, а не кнопка.','Start a fictional attention wave. Every NPC in your market branch receives the event; actual simulated buys and sells are determined by the engine, not the button.')}</p></div><div className="st-scenario-count" data-testid="studio-scenario-count" data-used={history.length}><ShieldCheck size={15}/><span>SIM · {history.length}<small>{t('Сценариев в истории','Saved scenarios')}</small></span></div></header>
   <nav className="st-scenario-switch" role="group" aria-label={t('Тип игрового сценария','Game scenario type')}>
      <button type="button" data-testid="studio-scenario-pump" aria-pressed={!dump} disabled={busy} onClick={()=>chooseMode('pump')}><TrendingUp size={15}/><span><strong>{t('Памп SIM','SIM pump')}</strong><small>{t('Волна внимания','Attention wave')}</small></span></button>
      <button type="button" data-testid="studio-scenario-dump" aria-pressed={dump} disabled={busy} onClick={()=>chooseMode('dump')}><TrendingDown size={15}/><span><strong>{t('Дамп SIM','SIM dump')}</strong><small>{t('Волна риска','Risk wave')}</small></span></button>
   </nav>
   <div className="st-scenario-grid">
     <div className="st-scenario-controls">
       <label>{t('Активная монета','Active token')}<select id="st-pump-coin" data-testid={testKey+"-coin"} value={coinId} disabled={busy} onChange={e=>{setCoinId(e.target.value);setConfirm(false);setError('');attempt.current={key:'',id:''};}}><option value="">{t('Выберите монету','Select a token')}</option>{active.map(c=><option key={c.id} value={c.id}>{c.ticker} · {c.name}{c.creator==='player'?' · '+t('Ваша','Yours'):''}</option>)}</select></label>
       {choice&&<><p className="st-scenario-topic">{t('Контекст NPC','NPC context')}: {themeLabel(choice.topic??choice.studioTheme??'classic',lang)}</p><ContextBadges context={choice.context} lang={lang}/></>}
       <div className="st-stress-fields"><label>{t('Сила сценария','Scenario strength')}<select data-testid="studio-scenario-strength" value={strength} disabled={busy||confirm} onChange={e=>{setStrength(e.target.value as StressLevel);setError('');attempt.current={key:'',id:''};}}>{STUDIO_STRENGTHS.map(v=><option key={v} value={v}>{stressLabel(v,lang)}</option>)}</select></label>
       <label>{t('Длительность','Duration')}<select data-testid="studio-scenario-duration" value={duration} disabled={busy||confirm} onChange={e=>{setDuration(Number(e.target.value) as StressDuration);setError('');attempt.current={key:'',id:''};}}>{STUDIO_WAVE_DURATIONS.map(v=><option key={v} value={v}>{v} {t('сек. SIM','SIM sec')}</option>)}</select></label></div>
       <div className="st-stress-preview" data-testid="studio-stress-preview" data-strength={strength} data-duration={duration}><small>{t('Иллюстративный диапазон стресс-теста · не прогноз','Illustrative stress-test range · not a forecast')}</small><strong>{stressRange(mode,strength,lang)}</strong><p>{t('Это параметры желаемой волатильности сценария, не обещание роста или падения. Фактический результат зависит от виртуальных резервов и решений NPC.','These are illustrative scenario-intensity targets, not promised gains or losses. Actual outcomes depend on simulated reserves and NPC decisions.')}</p></div>
       <div className="st-scenario-facts"><span><Clock3 size={14}/>{dump?t('Окно риска','Risk window'):t('Окно внимания','Attention window')} <b>{duration}s</b></span></div>
       <small className="st-wave-rule">{t('Можно запускать подряд. На одной монете новая волна заменяет предыдущую; на разных монетах они идут независимо.','Launch back to back. A new wave replaces the previous one on the same token; waves on different tokens run independently.')}</small>
       <div className={"st-scenario-readiness "+(can?'ready':'blocked')} data-testid="studio-scenario-readiness" data-ready={can} data-reason={reason} role="status">{can?<CheckCheck size={15}/>:<Clock3 size={15}/>}<span>{readiness}</span></div>
       {confirm?<div className="st-scenario-confirm"><strong>{dump?t('Запустить учебную волну риска для ','Run the fictional risk wave for '):t('Запустить игровую волну внимания для ','Run the fictional attention wave for ')}{choice?.ticker}?</strong><small>{stressLabel(strength,lang)} · {duration} {t('сек. SIM','SIM sec')} · {t('Стресс-тест без гарантии результата','Stress test without guaranteed result')}</small><small>{t('Ни покупка, ни продажа, ни изменение цены не гарантированы. Сценарий остаётся в вашем мире SIM.','No purchase, sale or price change is guaranteed. The scenario stays inside your SIM world.')}</small><div><button type="button" onClick={()=>setConfirm(false)}>{t('Отмена','Cancel')}</button><button type="button" className="st-pump-main" data-testid={testKey+"-confirm"} disabled={!can} onClick={()=>void run()}>{t('Подтвердить сценарий','Confirm scenario')}<ArrowRight size={14}/></button></div></div>:<button type="button" className="st-pump-main" data-testid={testKey+"-start"} disabled={!can} onClick={()=>setConfirm(true)}><RadioTower size={16}/>{dump?t('Запустить дамп SIM','Start SIM dump'):t('Запустить памп SIM','Start SIM pump')}<ArrowRight size={14}/></button>}
       {error&&<p className="st-feedback error" role="alert">{error}</p>}
       <small className="st-scenario-hint">{t('Только учебная симуляция. Не инструкция по реальной торговле или продвижению.','Educational simulation only. Not real-world trading or promotion advice.')}</small>
     </div>
     <div className="st-scenario-log">
       <div className="st-scenario-kicker"><Activity size={14}/>{t('ПРОТОКОЛ СОБЫТИЯ','EVENT LOG')}</div>
       {receipt&&news?.delivery?<div data-testid={"studio-"+receiptKind+"-receipt"} data-kind={receiptKind} data-strength={receiptStrength} data-duration={receiptDuration} data-scenario-id={receipt.id} data-recipients={news.delivery.recipients} data-pools={news.delivery.pools} data-buys={swaps?.buys??0} data-sells={swaps?.sells??0}>
         <h3><CheckCheck size={15}/>{receiptKind==='dump'?t('Волна риска зарегистрирована','Risk wave registered'):t('Игровая волна зарегистрирована','Scenario registered')}</h3>
         <small>{moment(news.time,lang)} UTC · {t('Личная ветка','Private branch')} · {stressLabel(receiptStrength,lang)} / {receiptDuration}s</small>
         <DeliveryBadge news={news} lang={lang}/>
         <div className="st-wave-trades"><div><small>{t('Покупки NPC','NPC buys')}</small><strong className="positive">{swaps?.buys??0}</strong></div><div><small>{t('Продажи NPC','NPC sells')}</small><strong className="negative">{swaps?.sells??0}</strong></div><div><small>{receiptKind==='dump'?t('Осталось риска','Risk remaining'):t('Осталось внимания','Attention remaining')}</small><strong data-testid="studio-wave-status" data-state={replaced?'replaced':s.tick>=ends?'finished':'active'}>{replaced?t('Заменена','Replaced'):s.tick>=ends?t('Завершена','Finished'):(ends-s.tick)+'s'}</strong></div></div>
         <p>{t('Учитываются только фактические свопы целевой монеты, связанные с этой волной.','Only actual target-token swaps linked to this wave are counted.')}</p><div className="st-observed-move" data-testid="studio-observed-move" data-value={swaps?.change}><small>{t('Наблюдаемое изменение марки между первой и последней сделкой в окне','Observed mark change between first and last swap in the window')}</small><strong>{observedLabel(swaps?.change,lang)}</strong><small>{t('Фактические игровые данные, не целевой диапазон и не доказательство причинности.','Actual simulated data, not the target range or proof of causation.')}</small></div>
         <div className="st-scenario-links"><button type="button" onClick={()=>openCoin(receipt.coinId)}>{t('График','Chart')}<ArrowUpRight size={13}/></button><button type="button" onClick={()=>openNews(receipt.id)}>{t('Лента','News')}<ArrowUpRight size={13}/></button></div>
       </div>:<div className="st-scenario-empty"><RadioTower size={22}/><p>{t('После запуска здесь появятся фактические получатели, счётчик времени и сделки NPC.','After launch, see actual recipients, remaining time and NPC trades here.')}</p></div>}
       {recent.length>0&&<div className="st-scenario-history" data-testid="studio-scenario-history" data-total={recent.length} data-all-history={history.length} data-page={page+1}>
         <div className="st-history-heading"><strong>{t('Прошлые сценарии','Previous scenarios')} · {recent.length}</strong><small>{t('Текущий мир','Current world')}</small></div>
         <div className="st-history-rows">{recent.slice(page*historyRows,(page+1)*historyRows).map(a=><button type="button" key={a.id} data-history-scenario-id={a.id} aria-pressed={a.id===receipt?.id} onClick={()=>setSelected(a.id)}><span>{s.coins.find(c=>c.id===a.coinId)?.ticker??a.coinId.slice(0,12)}</span><time>{a.kind==='dump'?t('Дамп','Dump'):t('Памп','Pump')} · {moment(EPOCH+a.createdTick,lang)} UTC</time></button>)}</div>
         {historyPages>1&&<div className="st-history-pagination"><button type="button" data-testid="studio-scenario-history-prev" disabled={page===0} onClick={()=>setHistoryPage(page-1)}>{t('Назад','Previous')}</button><span>{page+1} / {historyPages}</span><button type="button" data-testid="studio-scenario-history-next" disabled={page===historyPages-1} onClick={()=>setHistoryPage(page+1)}>{t('Далее','Next')}</button></div>}
       </div>}
     </div>
   </div>
 </section>;
}
