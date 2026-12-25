import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  CheckCheck,
  Clock3,
  Eye,
  GitBranch,
  Globe2,
  MessageCircle,
  Radio,
  PenLine,
  Repeat2,
  Search,
} from 'lucide-react';
import { translateEngineText, type News } from '@engine';
import {DeliveryBadge} from './studio-delivery';
import TopicTag from './TopicTag';
import ContextBadges from './ContextBadges';
import RealNewsPanel from './RealNewsPanel';
import {scenarioStats,stressLabel,observedLabel} from './stress-ui';
import { kindLabel } from './studio-labels';
import './studio.css';
import { market, useWorld } from './data';
import { compact, moment, tr } from './shared';
import { CoinAvatar } from './design/Visuals';
export default function NewsPage({
  id,
  openCoin,
  openNews,
}: {
  id: string;
  openCoin: (id: string) => void;
  openNews: (id: string) => void;
}) {
  const s = useWorld((x) => x.snapshot),
    l = useWorld((x) => x.progress.settings.language),
    [filter, setFilter] = useState('all'),
    [q, setQ] = useState(''),
    [page, setPage] = useState(12);
  const t = (r: string, e: string) => tr(l, r, e),
    T = (v: string) => translateEngineText(v, l);
  const side = useRef<HTMLElement>(null);
  useEffect(() => {
    if (id && window.matchMedia?.('(max-width:900px)').matches)
      side.current?.scrollIntoView?.({ behavior: 'instant', block: 'start' });
  }, [id]);
  const [cached, setCached] = useState<News | null>(null);
  const pick = s.news.find((n) => n.id === id) || undefined;
  useEffect(() => {
    if (pick?.creator!=='player' && pick) setCached(pick);
  }, [pick]);
  const detail =
    pick ||
    (cached?.id === id && cached?.creator!=='player' ? cached : undefined) ||
    (id ? market().newsById(id) : null);
  const tx=useMemo(()=>{
    if(!detail||(!detail.id.startsWith('sn-')&&detail.scenarioKind!=='interest-wave'&&detail.scenarioKind!=='risk-wave')||detail.creator!=='player'||!detail.coinIds[0])return null;
    const duration=detail.scenarioDuration??90;
    return scenarioStats(market(),detail.coinIds[0],detail.id,detail.time,Math.min(detail.time+duration+1,s.time+1));
  },[detail?.id,detail?.creator,detail?.scenarioKind,detail?.scenarioDuration,detail?.coinIds[0],detail?.time,s.time]);
  const titleText=(n:News)=>n.creator==='player'?n.title:T(n.title),bodyText=(n:News)=>n.creator==='player'?n.body:T(n.body);
  const labels = {
    unverified: t('Не подтверждено', 'Unverified'),
    corroborated: t('Есть подтверждение', 'Corroborated'),
    corrected: t('Опровержение', 'Corrected'),
  };
  const visible = s.news.filter(
    (n) =>
      (filter === 'all' || filter === n.credibility || (filter==='studio'&&n.creator==='player')) &&
      (titleText(n) + ' ' + n.author + ' ' + bodyText(n))
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const coinLinks = (ids: string[]) =>
    ids.map((id) => {
      const c = s.coins.find((c) => c.id === id) || market().detail(id)?.coin;
      return c ? (
        <button className="px-tag" key={id} onClick={() => openCoin(id)}>
          {c.ticker}
          <ArrowUpRight size={12} />
        </button>
      ) : null;
    });
  const real=id==='real';
  const tabs=<nav className="rn-tabs" role="group" aria-label={t('Раздел новостей','News section')}><button type="button" data-testid="news-tab-sim" aria-pressed={!real} onClick={()=>openNews('')}><Radio size={14}/>{t('Вымышленная лента · SIM','Fictional news · SIM')}</button><button type="button" data-testid="news-tab-real" aria-pressed={real} onClick={()=>openNews('real')}><Globe2 size={14}/>{t('Реальный мир · REAL','Real world · REAL')}</button></nav>;
  if(real)return <section className="px-page"><header className="px-heading"><div><div className="eyebrow"><Globe2 size={13}/> REAL CONTEXT / 06</div><h1>{t('Открытые источники','Public sources')}</h1><p>{t('Датированные реальные материалы отдельно от игровой симуляции.','Dated factual material, separate from the game simulation.')}</p></div><span className="px-tag">REAL · READ ONLY</span></header>{tabs}<RealNewsPanel lang={l}/></section>;
  return (
    <section className="px-page">
      <header className="px-heading">
        <div>
          <div className="eyebrow">
            <Radio size={13} /> SIGNAL DESK / 06
          </div>
          <h1>{t('Лента новостей', 'News wire')}</h1>
          <p>
            {t(
              'Вымышленная редакция. Сверяйте источник и наблюдайте реакцию рынка.',
              'A fictional newsroom. Compare sources and trace the market response.',
            )}
          </p>
        </div>
        <button className="st-studio-link" onClick={()=>{location.hash='studio/news';}}><PenLine size={14}/>{t('Написать новость','Write dispatch')}</button>
        <span className="px-tag">
          {t('ВЫМЫСЕЛ · НЕ НОВОСТИ', 'FICTION · NOT REAL NEWS')}
        </span>
      </header>
      {tabs}
      <div className="px-split">
        <div className="panel px-feed">
          <div className="px-tools">
            <label className="px-search">
              <Search size={15} />
              <input
                aria-label={t('Поиск новостей', 'Search news')}
                placeholder={t('Поиск по ленте', 'Search dispatches')}
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </label>
            <select
              aria-label={t('Достоверность', 'Credibility')}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">{t('Все источники', 'All sources')}</option>
              <option value="studio">{t('Моя студия','My studio')}</option>
              {Object.entries(labels).map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          {visible.slice(0, page).map((n) => (
            <article
              key={n.id}
              className={'px-post ' + (n.id === id ? 'selected' : '')}
            >
              <div className="px-byline">
                <CoinAvatar id={String(n.avatarSeed)} size={27} />
                <strong>{n.creator==='player'?t('Моя студия','My studio'):n.author}</strong>
                <small>{moment(n.time, l)} UTC</small>
              </div>
              <button className="px-postlink" onClick={() => openNews(n.id)}>
                {titleText(n)}
              </button>
              <p>{bodyText(n)}</p>
              <div className="px-flex">
                <TopicTag topic={n.topic} lang={l} news/>
                {n.scenarioKind&&<span className={"st-prv-tag "+(n.scenarioKind==='risk-wave'?'fake':'')}>{n.scenarioKind==='risk-wave'?t('Дамп SIM · игровая волна риска','SIM dump · fictional risk wave'):t('Памп SIM · игровая волна','SIM pump · fictional wave')}</span>}
                {n.studioKind&&<span className={'st-prv-tag '+n.studioKind}>{kindLabel(n.studioKind,l)} · SIM</span>}
                <span className={'px-badge ' + n.credibility}>
                  {labels[n.credibility]}
                </span>
                {coinLinks(n.coinIds)}
              </div>
              <ContextBadges context={n.context} lang={l}/>
              <DeliveryBadge news={n} lang={l}/>
              <button
                className="px-post-meta"
                onClick={() => openNews(n.id)}
                aria-label={t(
                  'Комментарии и история распространения',
                  'Comments and propagation history',
                )}
              >
                <Eye size={14} />
                {compact(n.views, l)}
                <MessageCircle size={14} />
                {compact(n.comments, l)}
                <Repeat2 size={14} />
                {compact(n.reposts, l)}
              </button>
            </article>
          ))}
          {!visible.length && (
            <p className="empty-state">
              {t(
                'По этому фильтру сообщений нет.',
                'No dispatches match these filters.',
              )}
            </p>
          )}
          {visible.length > page && (
            <button className="px-btn" onClick={() => setPage((n) => n + 12)}>
              {t('Показать ещё', 'Load more')}
            </button>
          )}
        </div>
        <aside ref={side} className="panel px-side" id="news-evidence">
          <div className="eyebrow">
            <GitBranch size={13} />
            {t('КАРТА РАСПРОСТРАНЕНИЯ', 'PROPAGATION MAP')}
          </div>
          {detail ? (
            <>
              <h2>{titleText(detail)}</h2>
              <span className="px-badge">{labels[detail.credibility]}</span>
              <TopicTag topic={detail.topic} lang={l} news/>
              <ContextBadges context={detail.context} lang={l} testId="news-context-analysis" detail/>
              {detail.scenarioKind&&<span className={"st-prv-tag "+(detail.scenarioKind==='risk-wave'?'fake':'')}>{detail.scenarioKind==='risk-wave'?t('Дамп SIM · игровая волна риска','SIM dump · fictional risk wave'):t('Памп SIM · игровая волна','SIM pump · fictional wave')}</span>}
              {detail.scenarioKind&&<div className="st-topic-hint" data-testid="news-scenario-parameters" data-strength={detail.scenarioStrength??'normal'} data-duration={detail.scenarioDuration??90}>{stressLabel(detail.scenarioStrength??'normal',l)} · {detail.scenarioDuration??90}s SIM</div>}
              <DeliveryBadge news={detail} lang={l} detail/>
              {detail.studioKind&&<span className={'st-prv-tag '+detail.studioKind}>{kindLabel(detail.studioKind,l)} · SIM</span>}
              {tx&&<div className="st-evidence" data-testid="studio-news-effect"><strong>{t('Реакция виртуальных NPC','Virtual NPC response')}</strong><br/>{t('Свопы целевой монеты, связанные с этой публикацией: ','Linked swaps on the target coin: ')}{t('покупки','buys')} {tx.buys} · {t('продажи','sells')} {tx.sells}. {t('Окно наблюдения: ','Observation window: ')}{detail.scenarioDuration??90} {t('игровых секунд.','simulation seconds.')}{detail.scenarioKind&&<div className="st-observed-move" data-testid="news-observed-move" data-value={tx.change}><small>{t('Изменение марки между первой и последней сделкой','Mark change between first and last swap')}</small><strong>{observedLabel(tx.change,l)}</strong><small>{t('Реальный результат симуляции, не прогноз.','Observed simulation outcome, not a forecast.')}</small></div>}</div>}
              <h3>
                <Clock3 size={15} />
                {t('Хронология', 'Timeline')}
              </h3>
              <ol className="px-timeline">
                {detail.trail.map((v, i) => (
                  <li key={i}>
                    <small>{moment(v.time, l)} UTC</small>
                    <span>{T(v.label)}</span>
                  </li>
                ))}
              </ol>
              <h3>
                <MessageCircle size={15} />
                {t('Обсуждение NPC', 'NPC discussion')}
              </h3>
              {detail.replies.length===0&&<p>{t('Реплик NPC пока нет.','No NPC replies yet.')}</p>}
              {detail.replies.map((v, i) => (
                <div className="px-reply" key={i}>
                  <strong>{v.author}</strong>
                  <p>{T(v.text)}</p>
                </div>
              ))}
              <h3>{t('На график', 'Open chart')}</h3>
              <div className="px-flex">{coinLinks(detail.coinIds)}</div>
            </>
          ) : (
            <>
              <h2>{t('Выберите публикацию', 'Select a dispatch')}</h2>
              <p>
                {t(
                  'Откройте заголовок, чтобы сопоставить время публикации, реакции NPC и свечи связанных проектов.',
                  'Open a headline to compare publication time, NPC reactions and related project candles.',
                )}
              </p>
              <CheckCheck size={25} />
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
