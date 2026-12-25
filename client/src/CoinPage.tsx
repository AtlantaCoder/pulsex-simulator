import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  Eye,
  Flag,
  Pause,
  Play,
  NotebookPen,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  translateEngineText,
  type Timeframe,
  type MarketEvent,
  type MarketPrint,
  type NPC,
} from '@engine';
import { market, mutate, tell, useWorld } from './data';
import MarketChart from './market-chart';
import { TradeTicket } from './Trade';
import { CoinAvatar } from './design/Visuals';
import { BotAvatar } from './BotAvatar';
import { BotIdentity, BotProfile, BotRoster, LiveMarketFlow, StateLabel } from './crowd-ui';
import { mergeFills, personalPrints } from './market-history';
import { compact, moment, number, pct, time } from './shared';
import { priceText } from './chart-series';
import {kindLabel} from './studio-labels';
import TopicTag from './TopicTag';
import ContextBadges from './ContextBadges';
import {stressLabel} from './stress-ui';
import FailureNotice from './FailureNotice';
import './studio.css';
import './coin-page.css';
type Props = {
  coinId: string;
  openCoin: (id: string) => void;
  openNews: (id: string) => void;
};
const tabs = [
  'Activity',
  'Holders',
  'Top Participants',
  'Developer',
  'News',
  'Security',
  'History',
] as const;
type Tab = (typeof tabs)[number];
const ruTabs: Record<Tab, string> = {
  Activity: 'Активность',
  Holders: 'Держатели',
  'Top Participants': 'Участники',
  Developer: 'Разработчик',
  News: 'Новости',
  Security: 'Риски',
  History: 'История',
};
function Actor({
  actor,
  children,
  lang,
}: {
  actor: NPC;
  children?: React.ReactNode;
  lang: 'ru' | 'en';
}) {
  return (
    <div className="cp-actor">
      <BotIdentity actor={actor} lang={lang} size={34} />
      <StateLabel state={actor.state} lang={lang} />
      {children}
    </div>
  );
}
export default function CoinPage({ coinId, openCoin, openNews }: Props) {
  const snapshot = useWorld((x) => x.snapshot),
    progress = useWorld((x) => x.progress),
    account = useWorld((x) => x.user),
    busy = useWorld((x) => x.busy),
    status = useWorld((x) => x.status);
  const lang = progress.settings.language,
    ru = lang === 'ru',
    t = (a: string, b: string) => (ru ? a : b);
  const [tf, setTf] = useState<Timeframe>('1S'),
    [tab, setTab] = useState<Tab>('Activity'),
    [actorId, setActorId] = useState(''),
    [note, setNote] = useState(''),
    [marked, setMarked] = useState(''),
    [markedFill, setMarkedFill] = useState(''),
    [tapeFilter, setTapeFilter] = useState<'all'|'buy'|'sell'|'player'>('all'),
    [tapePause, setTapePause] = useState<{context:string;fills:MarketPrint[]}|null>(null),[creatorOpen,setCreatorOpen]=useState(false),[historyOffset,setHistoryOffset]=useState(0),[newsOffset,setNewsOffset]=useState(0);
  const attempt = useRef('');
  const [noteKey, setNoteKey] = useState('');
  const identity = account?.id || 'guest';
  const storageKey = identity + '|' + coinId,
    saved = progress.notes[coinId] || '';
  const pausedTape = tapePause?.context===storageKey?tapePause.fills:null;
  const observed = progress.watchlist.includes(coinId),
    inBook = progress.portfolio.some((c) => c.coinId === coinId);
  const already = progress.studied.includes(coinId);
  useEffect(() => {
    // StrictMode remounts must not duplicate mutations. A guest is distinct from a signed-in identity.
    if (
      !coinId ||
      already ||
      (account && status !== 'live') ||
      attempt.current === storageKey
    )
      return;
    attempt.current = storageKey;
    void mutate({ action: 'study', coinId }).then((ok) => {
      if (!ok && attempt.current === storageKey) attempt.current = '';
    });
  }, [coinId, already, account, status, storageKey]);
  useEffect(() => {
    setNote(saved);
    setNoteKey(storageKey);
  }, [storageKey, saved]);
  useEffect(() => {
    setMarked('');
    setActorId('');
    setMarkedFill('');
    setTapePause(null);
    setTapeFilter('all');setCreatorOpen(false);setHistoryOffset(0);setNewsOffset(0);
  }, [coinId, identity]);
  useEffect(() => {
    if (!markedFill || tab !== 'Activity') return;
    const container = document.getElementById('cp-results');
    const row = container?.querySelector('[data-marked-fill="true"]');
    if (container && row) {
      const a = container.getBoundingClientRect(), b = row.getBoundingClientRect();
      if (b.top < a.top || b.bottom > a.bottom) container.scrollTop += b.top - a.top - 52;
    }
  }, [markedFill, tab]);
  const d = useMemo(() => market().detail(coinId), [coinId, snapshot]),
    candles = useMemo(
      () => market().candles(coinId, tf, 180),
      [coinId, tf, snapshot],
    );
  // Re-resolve actual saved player swaps when the latest visible order changes.
  // NPC tape retention must not erase player chart markers. Never invent a print
  // from a receipt, and never leak a previous signed-in identity's trades.
  const flows = progress.trading.marketFlow;
  const latestVisibleOwn = (flows ?? []).reduce((last,f) => f.coinId===coinId&&f.time<=snapshot.time&&!f.anchor?Math.max(last,f.time):last,-Infinity);
  const ownFills = useMemo(() => personalPrints(market(),coinId,flows,latestVisibleOwn),[coinId,flows,latestVisibleOwn,identity,snapshot.seed]);
  const allFills = useMemo(() => mergeFills(d?.fills ?? [],ownFills),[d,ownFills]);
  // The creator index is deterministic. Hydrate only when the user opens a
  // creator's history instead of rebuilding twenty archived tapes per quote.
  const creatorKey=d?.coin.launch?.creatorId;
  const creatorHistory=useMemo(()=>creatorOpen&&creatorKey?market().creatorHistory(creatorKey,20):[],[creatorOpen,creatorKey,snapshot.seed]);
  if (!d)
    return (
      <section className="workspace">
        <p className="empty-state">
          {t(
            'Этот проект пока не появился на рынке.',
            'This project has not entered the simulation yet.',
          )}
        </p>
      </section>
    );
  const c = d.coin,
    actorById = new Map(d.participants.map((a) => [a.id, a])),
    active =
      d.developer.id === actorId
        ? d.developer
        : d.participants.find((x) => x.id === actorId);
  const liveCoin = snapshot.coins.some(x=>x.id===c.id);
  const historyList=[...d.events].sort((a,b)=>b.time-a.time),histPages=Math.max(1,Math.ceil(historyList.length/25)),histPage=Math.min(historyOffset,histPages-1),newsPages=Math.max(1,Math.ceil(d.news.length/25)),newsPage=Math.min(newsOffset,newsPages-1);
  const pager=(page:number,pages:number,setPage:(n:number)=>void)=>pages>1&&<div className="registry-pagination"><button disabled={page===0} onClick={()=>setPage(page-1)}>{t('Назад','Previous')}</button><span>{page+1} / {pages}</span><button disabled={page===pages-1} onClick={()=>setPage(page+1)}>{t('Далее','Next')}</button></div>;
  const setEvent = (ev: MarketEvent) => {
    if (ev.newsId) {
      openNews(ev.newsId);
      return;
    }
    setMarked(ev.id);setHistoryOffset(Math.floor(Math.max(0,historyList.findIndex(e=>e.id===ev.id))/25));
    setTab('History');
  };
  const setFill = (fill: MarketPrint) => {
    setTab('Activity');
    setActorId('');
    setTapeFilter('all');
    setTapePause(null);
    setMarkedFill(fill.id);
  };
  const chartPrice = priceText(c.price);
  const stats: [
    [string, string],
    [string, string],
    [string, string],
    [string, string],
  ] = [
    [t('Цена · SIM', 'Price · SIM'), chartPrice],
    [t('Капитализация', 'Market cap'), compact(c.marketCap, lang)],
    [t('Ликвидность', 'Liquidity'), compact(c.liquidity, lang)],
    [t('Держатели', 'Holders'), number(c.holders, lang, 0)],
  ];
  const rows = (pausedTape ?? allFills)
    .filter(f=>(!active||f.npcId===active.id)&&(tapeFilter==='all'||(tapeFilter==='player'?f.source==='player':f.side===tapeFilter)));
  const tape = rows.slice(0, 100);
  if (markedFill && !tape.some(f => f.id === markedFill)) {
    const selected = rows.find(f => f.id === markedFill);
    if (selected) tape.push(selected);
  }
  const role = (n: NPC) => {
    setActorId(n.id);
    setMarkedFill('');
    setTapeFilter('all');
    setTapePause(null);
    setTab('Activity');
    const panel=document.getElementById('cp-results');if(panel)panel.scrollTop=0;
  };
  const star = () =>
      void mutate({ action: 'watch', coinId, enabled: !observed }),
    book = () => void mutate({ action: 'portfolio', coinId, enabled: !inBook });
  return (
    <section className="workspace cp-workspace">
      <div className="cp-top">
        <div className="cp-project">
          <CoinAvatar id={coinId} seed={c.avatarSeed} size={49} />
          <div>
            <span className="eyebrow">
              {t('ДОСЬЕ ПРОЕКТА', 'PROJECT INTELLIGENCE')}
            </span>
            <h1>
              <span lang={c.theme==='cn'?'zh-Hans':undefined}>{c.themeName||c.name}</span> <em>{c.ticker}</em>{c.themeName&&c.themeName!==c.name&&<small className="cp-alt-name">{c.name}</small>}
            </h1>
            <TopicTag topic={c.topic} lang={lang}/><ContextBadges context={c.context} lang={lang} testId="coin-context-analysis"/>
            {c.launch&&<div className="cp-launch-meta" data-testid="coin-launch-creator" data-creator-id={c.launch.creatorId} data-family-id={c.launch.familyId} data-sequence={c.launch.sequence} data-lifecycle={c.lifecycle}>
              <span className="st-prv-tag">NPC · {t('Вымышленный проект','Fictional token')} · SIM</span> <b>{c.launch.creatorName}</b>
              <p>{ru?c.launch.familyNameRu??c.launch.familyName:c.launch.familyName} · {t('Запуск','Launch')} #{c.launch.sequence} · {t('Предыдущие запуски','Previous launches')}: {c.launch.previousLaunches}</p>
              <p className="st-coin-bio">{ru?c.launch.descriptionRu??c.description:c.description}</p>
              <button type="button" className="cp-action" data-testid="launch-creator-history" aria-expanded={creatorOpen} onClick={()=>setCreatorOpen(!creatorOpen)}>{creatorOpen?t('Скрыть историю','Hide history'):t('Последние 20 запусков NPC','Latest 20 NPC launches')} <ChevronDown size={14}/></button>
              {creatorOpen&&<div className="cp-launch-history">{creatorHistory.length?creatorHistory.map(x=><button type="button" key={x.id} data-coin-id={x.id} onClick={()=>openCoin(x.id)}><b>{x.ticker}</b><span>{x.themeName||x.name}</span><small>{x.lifecycle==='retired'?t('Архив','Dead'):t('Активна','Live')}</small></button>):<small>{t('Других запусков пока нет','No other launches yet')}</small>}</div>}
              {c.launch.relatedCoinIds.length>0&&<div className="cp-launch-relations">{t('Связанные проекты','Related launches')}: {c.launch.relatedCoinIds.slice(0,8).map(id=><button key={id} onClick={()=>openCoin(id)}>{id.slice(-10)} ↗</button>)}</div>}
            </div>}
            {!liveCoin&&<span className="cp-dead-label">{t('Архив · новые сделки NPC завершены','Archived · NPC trading ended')}</span>}
            {c.creator==='player'&&<div><span className="st-prv-tag">{t('Монета из моей студии','My studio token')} · SIM</span><p className="st-coin-bio">{c.description}</p></div>}
            {c.theme==='cn'&&<span className="cp-theme-label" data-testid="coin-theme-cn"><b lang="zh-Hans" className="cp-theme-cn">{c.themeName||'中文'}</b>{t('Вымышленная китайскоязычная тема','Fictional Chinese-language theme')}</span>}
          </div>
        </div>
        <label className="cp-select">
          <span className="sr-only">
            {t('Сменить проект', 'Switch project')}
          </span>
          <select
            aria-label={t('Сменить проект', 'Switch project')}
            value={coinId}
            onChange={(e) => openCoin(e.target.value)}
          >
            {!snapshot.coins.some((x) => x.id === coinId) && (
              <option value={coinId}>
                {c.ticker} · {c.name}
              </option>
            )}
            {snapshot.coins.map((x) => (
              <option key={x.id} value={x.id}>
                {x.ticker} · {x.name}
              </option>
            ))}
          </select>
          <ChevronDown size={14} />
        </label>
      </div>
      <div className="cp-overview">
        {stats.map(([label, val], i) => (
          <div key={label}>
            <small>{label}</small>
            <strong>
              {val}
              {i === 0 && (
                <b className={c.changePct >= 0 ? 'positive' : 'negative'}>
                  {pct(c.changePct)}
                </b>
              )}
            </strong>
          </div>
        ))}
      </div>
      <FailureNotice coin={c} lang={lang} openResearch={()=>setTab('Security')}/>
      {c.interestWave&&<div className={"cp-interest-wave "+(c.interestWave.kind==='dump'?'risk':'')} data-testid="coin-interest-wave" data-direction={c.interestWave.kind==='dump'?'dump':'pump'} data-strength={c.interestWave.strength??'normal'} data-duration={c.interestWave.duration??(c.interestWave.endsAt-c.interestWave.startsAt)} data-scenario-id={c.interestWave.id} data-seconds={Math.max(0,c.interestWave.endsAt-snapshot.time)}><Activity size={14}/>{c.interestWave.kind==='dump'?t('Дамп SIM · волна риска','SIM dump · risk wave'):t('Памп SIM · волна внимания','SIM pump · attention wave')} <span>{stressLabel(c.interestWave.strength??'normal',lang)}</span><b>{Math.max(0,c.interestWave.endsAt-snapshot.time)}s</b><button type="button" onClick={()=>openNews(c.interestWave!.id)}>{t('Протокол','Event log')}</button></div>}
      {snapshot.coins.some(x=>x.id===coinId)&&<div className="cp-scenario-shortcuts"><button type="button" className="cp-pump-shortcut" onClick={()=>{location.hash='studio/pump/'+encodeURIComponent(coinId);}}>{t('Памп SIM','SIM pump')} <ArrowRight size={13}/></button><button type="button" className="cp-pump-shortcut" onClick={()=>{location.hash='studio/dump/'+encodeURIComponent(coinId);}}>{t('Дамп SIM','SIM dump')} <ArrowRight size={13}/></button></div>}
      <button type="button" className="sim-shortcut" onClick={()=>{const node=document.getElementById('sim-trade-ticket');node?.focus({preventScroll:true});node?.scrollIntoView({block:'start'});}}>{t('К торговле SIM','Open SIM ticket')} <ArrowRight size={13}/></button>
      <div className="cp-body">
        <div className="cp-main">
          <LiveMarketFlow coin={c} at={snapshot.time} live={liveCoin} lang={lang} count={d.participants.length} onBots={()=>{setTab('Top Participants');setActorId('');setMarkedFill('');const panel=document.getElementById('cp-results');if(panel)panel.scrollTop=0;}} />
          <MarketChart
            coinId={c.id}
            contextId={identity}
            candles={candles}
            events={d.events}
            fills={allFills}
            activity={{buys:c.buys10s,sells:c.sells10s}}
            waveActive={c.waveActive}
            timeframe={tf}
            onTimeframe={setTf}
            language={lang}
            price={c.price}
            supply={c.supply}
            ticker={c.ticker}
            lowPower={progress.settings.lowPower}
            onEvent={setEvent}
            onFill={setFill}
          />
          <div className="cp-table-section">
            <div
              className="cp-tabs"
              role="tablist"
              aria-label={t('Данные проекта', 'Project data')}
            >
              {tabs.map((x) => (
                <button
                  type="button"
                  key={x}
                  role="tab"
                  aria-selected={tab === x}
                  aria-controls="cp-results"
                  id={'cp-tab-' + tabs.indexOf(x)}
                  onClick={() => {
                    setTab(x);
                    setMarked('');
                    setMarkedFill('');
                    if (x === 'Activity') {setActorId('');setTapeFilter('all');setTapePause(null);}
                  }}
                >
                  {ru ? ruTabs[x] : x}
                </button>
              ))}
            </div>
            <div
              role="tabpanel"
              id="cp-results"
              aria-labelledby={'cp-tab-' + tabs.indexOf(tab)}
              className="cp-results"
            >
              {tab === 'Activity' && (
                <>
                  {active && <BotProfile key={active.id} actor={active} newsById={id=>market().newsById(id)} openNews={openNews} lang={lang} fills={allFills} at={snapshot.time} close={()=>{setActorId('');setTapeFilter('all');}} />}
                  <div className="cp-tape-label">
                    <span><i className={pausedTape||!liveCoin?'is-paused':''}/>{pausedTape?t('ЛЕНТА НА ПАУЗЕ','TAPE PAUSED'):liveCoin?t('ЛЕНТА СВОПОВ SIM','SIM SWAP TAPE'):t('АРХИВ СВОПОВ SIM','SIM SWAP ARCHIVE')}</span>
                    <small>{t('Ваша ветка','Your market branch')} · {tape.length}</small>
                  </div>
                  <div className="cp-tape-toolbar" role="group" aria-label={t('Фильтр ленты','Tape filter')}>
                    <div>{(['all','buy','sell','player'] as const).map(f=><button type="button" key={f} aria-pressed={tapeFilter===f} onClick={()=>{setTapeFilter(f);setMarkedFill('');if(f==='player')setActorId('');}}>{f==='all'?t('Все','All'):f==='buy'?t('Покупки','Buys'):f==='sell'?t('Продажи','Sells'):t('Мои','Mine')}</button>)}</div>
                    <button type="button" aria-pressed={!!pausedTape} data-testid="pause-tape" onClick={()=>setTapePause(current=>current?.context===storageKey?null:{context:storageKey,fills:allFills})}>{pausedTape?<Play size={11}/>:<Pause size={11}/>} {pausedTape?t('Продолжить','Resume'):t('Пауза','Pause')}</button>
                  </div>
                  {tape.length ? (
                    <table className="cp-trade-tape" data-testid="market-tape" data-paused={!!pausedTape}>
                      <thead><tr>
                        <th>{t('Время UTC', 'Time UTC')}</th>
                        <th>{t('Сторона / участник', 'Side / actor')}</th>
                        <th>{t('Токены', 'Tokens')}</th>
                        <th>{t('Исполнение / марка', 'Fill / mark')}</th>
                        <th>{t('Объём SIM', 'SIM volume')}</th>
                      </tr></thead>
                      <tbody>{tape.map(f => {
                        const actor=actorById.get(f.npcId);
                        return <tr key={f.id} className={!pausedTape&&!progress.settings.lowPower&&liveCoin&&f.time>=snapshot.time-1?'cp-fresh-fill':''} data-marked-fill={f.id === markedFill} data-trade-side={f.side} data-trade-source={f.source} data-actor-id={f.npcId} data-bot-language={f.theme==='cn'?'zh':undefined} data-news-id={f.studioNewsId} data-wave={f.wave===true} data-fill-id={f.id} data-time={f.time} data-price={f.price} data-mark-price={f.markPrice} data-notional={f.notional} data-quantity={f.quantity}>
                          <td><time dateTime={new Date(f.time * 1000).toISOString()} title={moment(f.time, lang)}>{time(f.time)}</time></td>
                          <td>
                            <strong className={f.side === 'buy' ? 'positive' : 'negative'}>{f.side === 'buy' ? t('Покупка', 'Buy') : t('Продажа', 'Sell')}{f.source === 'player' && <em> SIM</em>}{f.wave&&<em className="cp-wave-print" title={t('Фактический своп во время вымышленного всплеска спроса','Actual swap during the fictional demand wave')}> W</em>}</strong>
                            {f.studioNewsId&&<button type="button" className="st-tape-news" title={t('Открыть связанную новость студии','Open linked studio dispatch')} onClick={()=>openNews(f.studioNewsId!)}>{t('Новость','News')} ↗</button>}
                            {actor&&f.source==='npc'?<button className="cp-tape-actor" type="button" data-bot-id={actor.id} onClick={()=>role(actor)} aria-label={t('Профиль '+actor.name,'Profile '+actor.name)}><BotAvatar seed={actor.avatarSeed} size={21}/><span><b lang={actor.theme==='cn'?'zh-Hans':undefined}>{actor.name}</b><small>{actor.theme==='cn'&&<span className="cp-bot-language" lang="zh-Hans">中文 · </span>}{translateEngineText(actor.role,lang)}</small></span></button>:<small>{f.source==='player'?t('Вы · SIM','You · SIM'):translateEngineText(f.role,lang)}</small>}
                          </td>
                          <td title={priceText(f.quantity)}>{compact(f.quantity, lang)}</td>
                          <td><span title={t('Средняя цена исполнения', 'Average execution price')}>{priceText(f.price)}</span><small title={t('Марка AMM после сделки', 'AMM mark after fill')}>{priceText(f.markPrice)}</small></td>
                          <td title={priceText(f.notional)}>{compact(f.notional, lang)}</td>
                        </tr>;
                      })}</tbody>
                    </table>
                  ) : (
                    <Empty text={t('Нет свопов в доступной истории. Ожидается новая активность.', 'No swaps in the available history. Waiting for new activity.')} />
                  )}
                </>
              )}
              {(tab === 'Holders' || tab === 'Top Participants') && (
                <BotRoster actors={d.participants} holding={tab==='Holders'} lang={lang} select={role} />
              )}
              {tab === 'Developer' && (
                <div className="cp-subsection">
                  <Actor actor={d.developer} lang={lang} />
                  <p>
                    {t('Баланс разработчика составляет', 'The developer holds')}{' '}
                    <strong>{number(c.devPct, lang)}%</strong>{' '}
                    {t(
                      'виртуального предложения. Изучите фактические действия этого NPC и сопоставьте их с новостями.',
                      'of the fictional supply. Inspect this NPC’s actual actions and compare them with the news timeline.',
                    )}
                  </p>
                  <button
                    className="cp-action"
                    onClick={() => role(d.developer)}
                  >
                    <Users size={15} />
                    {t('История разработчика', 'Developer activity')}
                  </button>
                </div>
              )}
              {tab === 'News' &&
                (d.news.length ? (
                  <>{d.news.slice(newsPage*25,(newsPage+1)*25).map((n) => (
                    <button
                      className="cp-news-link"
                      key={n.id}
                      onClick={() => openNews(n.id)}
                    >
                      <small>
                        {moment(n.time, lang)} · {n.studioKind?kindLabel(n.studioKind,lang)+' · SIM':n.author}
                      </small>
                      <strong>{n.creator==='player'?n.title:translateEngineText(n.title,lang)}</strong>
                      <ArrowRight size={15} />
                    </button>
                  ))}{pager(newsPage,newsPages,setNewsOffset)}</>
                ) : (
                  <Empty
                    text={t(
                      'У этой монеты пока нет публикаций.',
                      'No stories have mentioned this coin yet.',
                    )}
                  />
                ))}
              {tab === 'Security' && (
                <div className="cp-subsection">
                  <h3>
                    <ShieldCheck size={17} />{' '}
                    {t('Сигналы для проверки', 'Signals to investigate')}
                  </h3>
                  <p>
                    {t(
                      'Индекс не является доказательством: сопоставляйте независимые признаки и время событий.',
                      'A score is not proof: corroborate independent signs and their timing.',
                    )}
                  </p>
                  <strong>{number(c.risk, lang, 0)} / 100</strong>
                  {c.signals.length ? (
                    <ul>
                      {c.signals.map((v, i) => (
                        <li key={i}>{translateEngineText(v, lang)}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>
                      {t(
                        'Сейчас выраженных сигналов нет.',
                        'No strong warning signals at this point.',
                      )}
                    </p>
                  )}
                </div>
              )}
              {tab === 'History' &&
                (d.events.length ? (
                  <div className="cp-history">
                    {historyList.slice(histPage*25,(histPage+1)*25).map((e,i) => (
                        <div
                          key={e.id+':'+i}
                          className={e.id === marked ? 'cp-highlight' : ''}
                        >
                          <time>{moment(e.time, lang)}</time>
                          <span>
                            <Flag size={12} />
                            {translateEngineText(e.label, lang)}
                          </span>
                          {e.newsId && (
                            <button
                              onClick={() => openNews(e.newsId!)}
                              aria-label={t('Открыть новость', 'Open news')}
                            >
                              <ArrowRight size={13} />
                            </button>
                          )}
                        </div>
                      ))}{pager(histPage,histPages,setHistoryOffset)}
                  </div>
                ) : (
                  <Empty
                    text={t(
                      'История проекта появится по мере развития рынка.',
                      'The event trail grows as the market develops.',
                    )}
                  />
                ))}
            </div>
          </div>
        </div>
        <aside className="cp-side">
          <TradeTicket key={storageKey} coin={c}/>
          <div className="cp-lab">
            <span className="eyebrow">RESEARCH DESK</span>
            <h2>{t('Наблюдение', 'Observation')}</h2>
            <p>
              {t(
                'Сохраните проект и сравните, что изменится. Наблюдение не покупает токены.',
                'Keep the project and compare later changes. Adding an observation does not buy tokens.',
              )}
            </p>
            <button
              className="cp-action"
              aria-pressed={observed}
              disabled={busy}
              onClick={star}
            >
              {observed ? <Check size={15} /> : <Eye size={15} />}{' '}
              {observed
                ? t('В избранном', 'On watchlist')
                : t('В избранное', 'Add to watchlist')}
            </button>
            <button
              className="cp-action"
              aria-pressed={inBook}
              disabled={busy}
              onClick={book}
            >
              {inBook ? <Check size={15} /> : <Bookmark size={15} />}{' '}
              {inBook
                ? t('В портфеле', 'In portfolio')
                : t('В портфель наблюдения', 'Add to portfolio')}
            </button>
          </div>
          <div className="cp-risk">
            <span className="eyebrow">
              {t('СТРУКТУРА РЫНКА', 'MARKET STRUCTURE')}
            </span>
            {[
              [t('Разработчик', 'Developer'), c.devPct],
              [t('Крупные держатели', 'Top holders'), c.topPct],
              [t('Автоактивность', 'Automation'), c.botPct],
            ].map(([label, v]) => (
              <div key={label}>
                <span>{label}</span>
                <b>{number(Number(v), lang, 1)}%</b>
                <i>
                  <i
                    style={{
                      width: Math.max(0, Math.min(100, Number(v))) + '%',
                    }}
                  />
                </i>
              </div>
            ))}
          </div>
          <form
            className="cp-notes"
            onSubmit={async (e) => {
              e.preventDefault();
              if (noteKey !== storageKey) return;
              const ok = await mutate({ action: 'note', coinId, text: note });
              if (ok) tell('Заметка сохранена.', 'Note saved.');
            }}
          >
            <label htmlFor="coin-note">
              <NotebookPen size={15} />
              {t('Моя заметка', 'Research note')}
            </label>
            <textarea
              id="coin-note"
              value={note}
              maxLength={1000}
              rows={4}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t(
                'Какие признаки стоит проверить?',
                'Which signs should you verify?',
              )}
            />
            <div>
              <small>{note.length}/1000</small>
              <button className="cp-action" disabled={busy || note === saved}>
                {t('Сохранить', 'Save note')}
              </button>
            </div>
          </form>
        </aside>
      </div>
    </section>
  );
}
function Empty({ text }: { text: string }) {
  return <p className="cp-hint">{text}</p>;
}
