import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  Eye,
  Flag,
  ListFilter,
  NotebookPen,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  translateEngineText,
  type Timeframe,
  type MarketEvent,
  type NPC,
} from '@engine';
import { market, mutate, tell, useWorld } from './data';
import MarketChart from './market-chart';
import { TradeTicket } from './Trade';
import { CoinAvatar } from './design/Visuals';
import { compact, moment, number, pct } from './shared';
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
      <CoinAvatar id={actor.id} seed={actor.avatarSeed} size={29} />
      <div>
        <strong>{actor.name}</strong>
        <small>{translateEngineText(actor.role, lang)}</small>
      </div>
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
  const [tf, setTf] = useState<Timeframe>('5S'),
    [tab, setTab] = useState<Tab>('Activity'),
    [actorId, setActorId] = useState(''),
    [note, setNote] = useState(''),
    [marked, setMarked] = useState('');
  const attempt = useRef('');
  const [noteKey, setNoteKey] = useState('');
  const identity = account?.id || 'guest';
  const storageKey = identity + '|' + coinId,
    saved = progress.notes[coinId] || '';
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
  }, [coinId]);
  const d = useMemo(() => market().detail(coinId), [coinId, snapshot]),
    candles = useMemo(
      () => market().candles(coinId, tf, 180),
      [coinId, tf, snapshot],
    );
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
        : d.participants.find((x) => x.id === actorId),
    counts = new Map<string, number>();
  for (const a of d.activity)
    counts.set(a.npcId, (counts.get(a.npcId) || 0) + 1);
  const setEvent = (ev: MarketEvent) => {
    if (ev.newsId) {
      openNews(ev.newsId);
      return;
    }
    setMarked(ev.id);
    setTab('History');
  };
  const chartPrice = number(c.price, lang, c.price < 0.01 ? 8 : 4);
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
  const rows = d.activity
    .filter((a) => !active || a.npcId === active.id)
    .slice()
    .sort((a, b) => b.time - a.time)
    .slice(0, 40);
  const role = (n: NPC) => {
    setActorId(n.id);
    setTab('Activity');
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
              {c.name} <em>{c.ticker}</em>
            </h1>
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
      <button type="button" className="sim-shortcut" onClick={()=>{const node=document.getElementById('sim-trade-ticket');node?.focus({preventScroll:true});node?.scrollIntoView({block:'start'});}}>{t('К торговле SIM','Open SIM ticket')} <ArrowRight size={13}/></button>
      <div className="cp-body">
        <div className="cp-main">
          <MarketChart
            candles={candles}
            events={d.events}
            timeframe={tf}
            onTimeframe={setTf}
            language={lang}
            price={c.price}
            ticker={c.ticker}
            lowPower={progress.settings.lowPower}
            onEvent={setEvent}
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
                    if (x === 'Activity') setActorId('');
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
                  {active && (
                    <div className="cp-filter">
                      <ListFilter size={14} />
                      <strong>{active.name}</strong>
                      <button onClick={() => setActorId('')}>
                        {t('Все участники', 'All participants')}
                      </button>
                    </div>
                  )}
                  {rows.length ? (
                    <div className="cp-feed">
                      {rows.map((a) => (
                        <div key={a.id}>
                          <time>{moment(a.time, lang)}</time>
                          <span>
                            <b>{actorById.get(a.npcId)?.name || a.npcId}</b>{' '}
                            {translateEngineText(a.action, lang)}
                          </span>
                          <code>{compact(a.volume, lang)} SIM</code>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Empty
                      text={t(
                        'Новые действия появятся после следующего события.',
                        'New activity appears after the next event.',
                      )}
                    />
                  )}
                </>
              )}
              {(tab === 'Holders' || tab === 'Top Participants') && (
                <>
                  <p className="cp-hint">
                    {tab === 'Holders'
                      ? t(
                          'Доля владения в игровой модели. Выберите участника для истории его действий.',
                          'Modeled ownership shares. Select a participant to inspect their activity.',
                        )
                      : t(
                          'Рейтинг по числу действий в доступной истории.',
                          'Ranked by activity in the available history.',
                        )}
                  </p>
                  {[...d.participants]
                    .sort((a, b) =>
                      tab === 'Holders'
                        ? b.sharePct - a.sharePct
                        : (counts.get(b.id) || 0) - (counts.get(a.id) || 0),
                    )
                    .map((n) => (
                      <button
                        className="cp-actor-link"
                        key={n.id}
                        onClick={() => role(n)}
                      >
                        <Actor actor={n} lang={lang}>
                          <strong>
                            {tab === 'Holders'
                              ? number(n.sharePct, lang, 2) + '%'
                              : counts.get(n.id) || 0}
                          </strong>
                          <ArrowRight size={14} />
                        </Actor>
                      </button>
                    ))}
                </>
              )}
              {tab === 'Developer' && (
                <div className="cp-subsection">
                  <Actor actor={d.developer} lang={lang} />
                  <p>
                    {t('Баланс разработчика составляет', 'The developer holds')}{' '}
                    <strong>{number(c.devPct, lang)}%</strong>{' '}
                    {t(
                      'виртуального предложения. Изучите действия владельца и сопоставьте их с новостями.',
                      'of the fictional supply. Compare the developer’s behavior with the news timeline.',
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
                  d.news.map((n) => (
                    <button
                      className="cp-news-link"
                      key={n.id}
                      onClick={() => openNews(n.id)}
                    >
                      <small>
                        {moment(n.time, lang)} · {n.author}
                      </small>
                      <strong>{translateEngineText(n.title, lang)}</strong>
                      <ArrowRight size={15} />
                    </button>
                  ))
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
                    {[...d.events]
                      .sort((a, b) => b.time - a.time)
                      .map((e) => (
                        <div
                          key={e.id}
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
                      ))}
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
