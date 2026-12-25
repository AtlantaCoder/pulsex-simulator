import {useRef,useState, type FormEvent} from 'react';
import {ArrowRight,ArrowUpRight,AudioLines,ChartCandlestick,CircleCheck,Coins,Feather,FlaskConical,LockKeyhole,Newspaper,PenLine,Plus,RadioTower,Shapes} from 'lucide-react';
import type {StudioCoin,StudioPost} from '@engine';
import {EPOCH,classifyStudioTopic,classifyStudioContext} from '@engine';
import {market,submitStudio,useWorld} from './data';
import {CoinAvatar} from './design/Visuals';
import {kindLabel,studioKinds,studioThemes,themeLabel} from './studio-labels';
import {moment} from './shared';
import PumpDesk from './PumpDesk';
import ContextBadges from './ContextBadges';
import fictionalIdeas from '../../shared/fictional-trend-ideas.json';
import {DeliveryBadge} from './studio-delivery';
import './studio.css';

type Props={openCoin:(id:string)=>void;openNews:(id:string)=>void;initialSection?:string};
type Feedback={ok:boolean;message:string;id?:string};
function Message({feedback,link,label}:{feedback:Feedback|null;link:(id:string)=>void;label:string}){
 return feedback?<div className={'st-feedback '+(feedback.ok?'success':'error')} role={feedback.ok?'status':'alert'}><span>{feedback.ok&&<CircleCheck size={15}/>} {feedback.message}</span>{feedback.id&&<button type="button" onClick={()=>link(feedback.id!)}>{label}<ArrowUpRight size={14}/></button>}</div>:null;
}
export default function Studio({openCoin,openNews,initialSection}:Props){
  const progress=useWorld(x=>x.progress), snap=useWorld(x=>x.snapshot), user=useWorld(x=>x.user), busy=useWorld(x=>x.busy);
  const lang=progress.settings.language, ru=lang==='ru', t=(r:string,e:string)=>ru?r:e, actor=user?.id||'guest';
  const studio=progress.studio, coins=studio?.coins??[], posts=studio?.posts??[];
  const [name,setName]=useState(''),[ticker,setTicker]=useState(''),[description,setDesc]=useState(''),[theme,setTheme]=useState<StudioCoin['theme']>('classic'),[manualTheme,setManualTheme]=useState(false);
  const [coinId,setCoin]=useState(''),[title,setTitle]=useState(''),[body,setBody]=useState(''),[kind,setKind]=useState<StudioPost['kind']>('report');
  const [tokenMsg,setTokenMsg]=useState<Feedback|null>(null),[newsMsg,setNewsMsg]=useState<Feedback|null>(null);
  const tokenAttempt=useRef({key:'',id:''}),postAttempt=useRef({key:'',id:''}),submitting=useRef(false);
  const draftContext=classifyStudioContext([name,ticker,description].join(' ')),inferredTheme=draftContext.topic,chosenTheme=manualTheme?theme:inferredTheme;
  const newsContext=classifyStudioContext(title+' '+body),detectedNewsTopic=newsContext.topic,linked=snap.coins.find(c=>c.id===coinId);
  const newsTopic=detectedNewsTopic!=='classic'?detectedNewsTopic:linked?.topic??linked?.studioTheme??(linked?.theme==='cn'?'cn':classifyStudioTopic(linked?.name??''));
  const [desk,setDesk]=useState<'tokens'|'posts'>('tokens');
  // Stable order regardless of market activity, with private listings grouped first.
  const sorted=[...snap.coins].sort((a,b)=>a.ticker.localeCompare(b.ticker)),mine=sorted.filter(c=>c.creator==='player'),base=sorted.filter(c=>c.creator!=='player');
  const delivery=newsMsg?.id?market().newsById(newsMsg.id):null;
  const launchDelivery=tokenMsg?.id?market().newsById("launch:"+tokenMsg.id):null;
  const archivedDelivery=(n:StudioPost)=>{const actual=n.seed===snap.seed&&market().newsById(n.id);return actual?<DeliveryBadge news={actual} lang={lang}/>:n.broadcast?<span className="st-delivery-legacy">{t('Доставлено в сохранённой ветке','Delivered in the saved branch')}</span>:<span className="st-delivery-legacy">{t('Архивная публикация','Historical dispatch')}</span>;};
  const textHint=t('Обычный текст без ссылок, @упоминаний и разметки.','Plain text only. No URLs, @mentions or markup.');
  const fail=(e?:string)=>{
    const code=(e||'').toUpperCase();
    if(code.includes('RATE_LIMIT'))return t('Слишком много публикаций подряд. Подождите минуту игрового времени.','Too many recent entries. Wait one simulation minute.');
    if(code.includes('LIMIT'))return t('Достигнут лимит личной студии.','Your private studio has reached its limit.');
    if(code.includes('CONFLICT')||code.includes('DUPLICATE')||code.includes('TICKER_IN_USE'))return t('Такой тикер или запись уже существует. Проверьте личный архив.','A matching ticker or entry already exists. Check your private archive.');
    if(code.includes('NOT_FOUND')||code.includes('INVALID_MARKET')||code.includes('TARGET_UNAVAILABLE'))return t('Монета больше не в активном рынке. Выберите другую.','This coin is no longer active. Choose another.');
    if(code.includes('INVALID')||code.includes('VALIDATION'))return t('Проверьте длину полей. Допустим обычный текст без ссылок и @упоминаний.','Check the field lengths. Use plain text without links or @mentions.');
    if(code.includes('STORAGE')||code.includes('BAD_STATE'))return t('Не удалось записать данные в этом браузере. Предыдущие записи не изменены.','Browser storage is unavailable or unreadable. Previous entries were not replaced.');
    if(code.includes('IDENTITY'))return t('Профиль сменился. Откройте студию заново.','The active profile changed. Open Studio again.');
    return t('Сохранение не подтверждено. Проверьте соединение и повторите без изменения полей.','Save not confirmed. Check your connection and retry without editing the fields.');
  };
  const idFor=(r:typeof tokenAttempt,obj:object)=>{const key=JSON.stringify(obj);if(r.current.key!==key)r.current={key,id:crypto.randomUUID()};return r.current.id;};
  const submitToken=async(e:FormEvent)=>{
    e.preventDefault();if(submitting.current||busy)return;submitting.current=true;
    try{
      const payload={name:name.trim(),ticker:ticker.trim().toUpperCase(),description:description.trim(),theme:chosenTheme};
      const result=await submitStudio({action:'createToken',...payload,requestId:idFor(tokenAttempt,payload)},actor);
      if(!result.id){setTokenMsg({ok:false,message:fail(result.error)});return;}
      setTokenMsg({ok:true,id:result.id,message:t('Монета вышла на виртуальный рынок.','Your coin is live in the simulation.')});
      setName('');setTicker('');setDesc('');setManualTheme(false);setCoin(result.id);setDesk('tokens');tokenAttempt.current={key:'',id:''};
    }finally{submitting.current=false;}
  };
  const submitPost=async(e:FormEvent)=>{
    e.preventDefault();if(submitting.current||busy)return;submitting.current=true;
    try{
      const payload={coinId,title:title.trim(),body:body.trim(),kind};
      const result=await submitStudio({action:'publishNews',...payload,requestId:idFor(postAttempt,payload)},actor);
      if(!result.id){setNewsMsg({ok:false,message:fail(result.error)});return;}
      setNewsMsg({ok:true,id:result.id,message:t('Запись появилась в личной ленте и истории монеты.','Dispatch added to your private feed and the coin timeline.')});
      setTitle('');setBody('');setDesk('posts');postAttempt.current={key:'',id:''};
    }finally{submitting.current=false;}
  };
  const scrollForm=(id:string)=>{document.getElementById(id)?.focus();};
  const options=(xs:typeof sorted)=>xs.map(c=><option key={c.id} value={c.id}>{c.ticker} · {c.name}</option>);
  return <section className="px-page studio-page">
    <header className="st-header"><div><div className="st-kicker"><span className="st-light"/>{t('ЛАБОРАТОРИЯ РЫНКА','MARKET LAB')} <span>/</span> 01.04</div>
      <h1>{t('Студия рынка','Market studio')}</h1><p>{t('Запустите мемкоин, напишите о нём новость и проследите за сделками вымышленных трейдеров.','Launch a memecoin, write a dispatch and follow the trades of fictional participants.')}</p></div>
      <div className="st-private"><LockKeyhole size={15}/><span>{user?t('Личный профиль','Private profile'):t('На этом устройстве','On this device')}</span></div></header>
    <div className="st-summary"><div><Coins/><span>{t('Ваши монеты','Your tokens')}</span><strong>{coins.length}<small>/12</small></strong></div><div><Newspaper/><span>{t('Ваши новости','Your dispatches')}</span><strong>{posts.length}<small>/40</small></strong></div><div><FlaskConical/><span>{t('Экономика','Economy')}</span><strong>SIM</strong></div></div>
    <nav className="st-jump" aria-label={t('Действия студии','Studio actions')}><button onClick={()=>scrollForm('st-token-name')}><Plus size={14}/>{t('Выпустить монету','Launch token')}</button><button onClick={()=>scrollForm('st-news-selector')}><PenLine size={14}/>{t('Написать новость','Write dispatch')}</button><button onClick={()=>scrollForm('st-pump-coin')}><RadioTower size={14}/>{t('Памп SIM','SIM pump')}</button></nav>
    <div className="st-two">
      <article className="st-panel"><div className="st-eyeline"><span>01 / {t('ЭМИССИЯ','ISSUANCE')}</span><Shapes size={18}/></div><h2>{t('Новая монета','New token')}</h2><p>{t('NPC получают доступ к торговле с момента выпуска. Ликвидность даёт симулятор; монеты и деньги не начисляются автору.','NPCs can trade from launch. The simulator supplies liquidity; the creator receives neither tokens nor cash.')}</p>
        <form onSubmit={submitToken} className="st-form">
          <div className="st-fields"><label>{t('Название','Token name')}<input id="st-token-name" data-testid="studio-token-name" required minLength={2} maxLength={40} placeholder={t('Например, Лунный мох','e.g. Lunar Moss')} value={name} onChange={e=>setName(e.target.value)}/></label>
          <label>{t('Тикер','Ticker')}<input data-testid="studio-token-ticker" type="text" className="st-mono" autoCapitalize="characters" spellCheck={false} required pattern="[A-Z][A-Z0-9]{1,7}" minLength={2} maxLength={8} title={t('2–8 латинских букв и цифр; первый символ — буква.','2–8 letters and digits, starting with a letter.')} placeholder="MOSS" value={ticker} onChange={e=>setTicker(e.target.value.toUpperCase())}/></label></div>
          <label>{t('Тема','Theme')}<select data-testid="studio-token-theme" value={chosenTheme} onChange={e=>{setManualTheme(true);setTheme(e.target.value as StudioCoin['theme']);}}>{Object.entries(studioThemes).map(([v,p])=><option value={v} key={v}>{p[ru?0:1]}</option>)}</select></label><div className="st-topic-hint" data-testid="studio-theme-suggestion" data-theme={inferredTheme}><span>{t('Контекст по тексту','Context from text')}: <strong>{themeLabel(inferredTheme,lang)}</strong></span>{manualTheme&&chosenTheme!==inferredTheme&&<button type="button" className="st-studio-link" onClick={()=>setManualTheme(false)}>{t('Использовать подсказку','Use suggestion')}</button>}</div><ContextBadges context={draftContext} lang={lang} testId="studio-context-analysis" detail={draftContext.labels.length>0}/>
          <label>{t('Описание','Description')}<textarea data-testid="studio-token-description" required minLength={3} maxLength={180} rows={3} placeholder={t('Идея и история вашего мема…','The story behind your meme…')} value={description} onChange={e=>setDesc(e.target.value)}/></label>
          <small className="st-hint">{textHint}</small>
          <button type="submit" className="st-submit mint" data-testid="studio-token-create" disabled={busy||coins.length>=12}><Plus size={16}/>{t('Выпустить монету','Launch token')}<ArrowRight size={15}/></button>
          <Message feedback={tokenMsg} link={openCoin} label={t('График и торговля','Chart & trading')}/>{launchDelivery?.delivery&&<><div data-testid="studio-launch-receipt" data-recipients={launchDelivery.delivery.recipients} data-pools={launchDelivery.delivery.pools} data-delivered-at={launchDelivery.delivery.at}><DeliveryBadge news={launchDelivery} lang={lang} detail/></div><button type="button" className="st-studio-link" data-testid="studio-open-launch-board" onClick={()=>{location.hash='pulse';}}>{t('Посмотреть закреплённый запуск в Pulse','View pinned launch in Pulse')}<ArrowUpRight size={13}/></button></>}
        </form></article>
      <article className="st-panel"><div className="st-eyeline signal"><span>02 / {t('РЕДАКЦИЯ','NEWS DESK')}</span><RadioTower size={18}/></div><h2>{t('Своя новость','Write a dispatch')}</h2><p>{t('Все активные NPC сразу увидят новость в вашей ветке рынка. Сделки и направление цены зависят от симуляции.','Every active NPC immediately receives your dispatch in your private market branch. Trades and direction depend on the simulation.')}</p>
        <form onSubmit={submitPost} className="st-form"><div className="st-fields news"><label>{t('Связанная монета','Linked token')}<select id="st-news-selector" data-testid="studio-news-coin" autoFocus={initialSection==='news'} required value={coinId} onChange={e=>setCoin(e.target.value)}><option value="">{t('Выберите монету','Select a token')}</option>{mine.length>0&&<optgroup label={t('Ваши монеты','Your tokens')}>{options(mine)}</optgroup>}<optgroup label={t('Рынок SIM','SIM market')}>{options(base)}</optgroup></select></label>
          <label>{t('Тип сообщения','Dispatch type')}<select data-testid="studio-news-kind" value={kind} onChange={e=>setKind(e.target.value as StudioPost['kind'])}>{Object.keys(studioKinds).map(k=><option key={k} value={k}>{kindLabel(k as StudioPost['kind'],lang)}</option>)}</select></label></div>
          <label>{t('Заголовок','Headline')}<input data-testid="studio-news-title" required minLength={3} maxLength={80} placeholder={t('Что произошло в мире игры?','What happened in the simulation?')} value={title} onChange={e=>setTitle(e.target.value)}/></label>
          <label>{t('Текст новости','Dispatch text')}<textarea data-testid="studio-news-body" required minLength={3} maxLength={420} rows={3} placeholder={t('Опишите вымышленное событие…','Describe the fictional event…')} value={body} onChange={e=>setBody(e.target.value)}/></label>
          <div className="st-topic-hint" data-testid="studio-news-topic" data-theme={newsTopic}>{t('Контекст новости для NPC','News context for NPCs')}: <strong>{themeLabel(newsTopic,lang)}</strong> · SIM</div><ContextBadges context={{...newsContext,topic:newsTopic}} lang={lang} testId="studio-news-context" detail={newsContext.labels.length>0}/>
          <small className="st-hint">{kind==='fake'?t('Читатели увидят метку «Игровой фейк».','Readers will see the “Fictional falsehood” label.'):textHint}</small>
          <button type="submit" className="st-submit signal" data-testid="studio-news-publish" disabled={busy||posts.length>=40}><Feather size={16}/>{t('Добавить в мою ленту','Publish to my feed')}<ArrowRight size={15}/></button><Message feedback={newsMsg} link={openNews} label={t('Открыть в ленте','Read dispatch')}/>
          {delivery&&<DeliveryBadge news={delivery} lang={lang} detail receipt/>}
        </form></article></div>
    <PumpDesk initialKind={initialSection?.startsWith('dump/')?'dump':'pump'} initialCoin={initialSection?.startsWith('pump/')||initialSection?.startsWith('dump/')?initialSection.slice(5):''} openCoin={openCoin} openNews={openNews}/>
    <section className="st-library st-idea-library" data-testid="studio-fictional-ideas"><header><div><div className="st-kicker">SIM / {t('ИДЕИ','INSPIRATION')}</div><h2>{t('Вымышленные идеи по мотивам культуры','Fictional culture-inspired ideas')}</h2></div></header><p>{t('Оригинальные игровые заготовки, не реальные токены или новости. Нажатие только заполняет черновик, не выпускает монету.','Original fictional game prompts, not real tokens or news. Selecting an idea only fills the draft; it does not launch a token.')}</p><div className="st-idea-grid">{fictionalIdeas.map(idea=><button type="button" key={idea.ticker} data-testid="studio-trend-idea" data-ticker={idea.ticker} disabled={busy} onClick={()=>{setName(idea.name);setTicker(idea.ticker);setDesc(idea.description);setTheme(idea.theme as StudioCoin['theme']);setManualTheme(true);setTokenMsg(null);requestAnimationFrame(()=>document.getElementById('st-token-name')?.focus());}}><span>{idea.ticker} · {themeLabel(idea.theme as StudioCoin['theme'],lang)}</span><strong>{idea.name}</strong><small>{t('Заполнить черновик','Fill draft')} ↗</small></button>)}</div></section>
    <section className="st-library"><header><div><div className="st-kicker">{t('ЛИЧНАЯ КОЛЛЕКЦИЯ','PRIVATE COLLECTION')}</div><h2>{t('Архив студии','Studio archive')}</h2></div><div role="group" aria-label={t('Раздел архива','Archive view')}><button type="button" aria-pressed={desk==='tokens'} onClick={()=>setDesk('tokens')}>{t('Монеты','Tokens')} <small>{coins.length}</small></button><button type="button" aria-pressed={desk==='posts'} onClick={()=>setDesk('posts')}>{t('Новости','Dispatches')} <small>{posts.length}</small></button></div></header>
      {desk==='tokens'? coins.length?[...coins].reverse().map(c=><div className="st-record" key={c.id}><CoinAvatar id={c.id} size={36}/><div><strong>{c.name} <i>{c.ticker}</i></strong><p>{c.description}</p></div><button data-testid="studio-open-coin" disabled={c.seed!==snap.seed} onClick={()=>openCoin(c.id)} aria-label={t('Открыть график ','Open chart for ')+c.ticker}><ChartCandlestick size={15}/><span>{t('График','Chart')}</span><ArrowUpRight size={14}/></button></div>):<div className="st-empty"><Coins size={22}/><div><strong>{t('Пока нет своих монет','No tokens yet')}</strong><p>{t('После выпуска здесь появятся описание и ссылка на торговый график.','After launch, your token and its trading chart will appear here.')}</p></div></div>
      : posts.length?[...posts].reverse().map(n=><div className="st-record" key={n.id}><div className="st-record-icon"><AudioLines size={17}/></div><div><strong>{n.title}</strong><p>{kindLabel(n.kind,lang)} · {moment(EPOCH+n.createdTick,lang)} UTC</p>{archivedDelivery(n)}</div><button data-testid="studio-open-news" disabled={n.seed!==snap.seed} onClick={()=>openNews(n.id)} aria-label={t('Открыть новость ','Read dispatch ')+n.title}><Newspaper size={14}/><span>{t('Лента','Feed')}</span><ArrowUpRight size={14}/></button></div>):<div className="st-empty"><Newspaper size={21}/><div><strong>{t('Пока нет публикаций','No dispatches yet')}</strong><p>{t('Добавьте заметку о любой активной монете. Она останется в вашей игре.','Write about any active token. Your dispatch stays inside your simulation.')}</p></div></div>}
    </section>
  </section>;
}
