import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Activity,
  ArrowDownUp,
  ArrowUpRight,
  AudioLines,
  Bookmark,
  Bot,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  ChevronsUp,
  CircleDot,
  Clock3,
  Eye,
  Info,
  Filter,
  FlagTriangleRight,
  Layers2,
  ListFilter,
  Newspaper,
  Pause,
  Radio,
  Radar,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Users,
  Waves,
  X,
} from 'lucide-react';
import type { Coin, MarketSnapshot, Stage } from '../../../engine/src/types';
import type {StudioTheme} from '@engine';
import {studioThemes,themeLabel} from '../studio-labels';
import TopicTag from '../TopicTag';
import { translateEngineText } from '../../../engine/src/content';
import { CoinAvatar, Sparkline } from './Visuals';
import FeaturedLaunch from '../FeaturedLaunch';
import PopulationSummary from '../PopulationSummary';
import {market} from '../data';
import {registryViews,registryEligible,coinMatchScore,normalizeCoinText,type RegistryView} from '../market-registry';
type Lang = 'ru' | 'en';
type Props = {
  page: string;
  snapshot: MarketSnapshot;
  liveSnapshot?: MarketSnapshot;
  lang: Lang;
  watch: string[];
  portfolio: string[];
  open: (id: string) => void;
  toggleWatch: (id: string) => void;
  togglePortfolio: (id: string) => void;
  layout: 'compact' | 'comfortable';
  wide?: boolean;
  low: boolean;
  basis?: Record<string, number>;
};
const stages: Stage[] = ['new', 'final', 'migrated'];
const stageLabels = {
  new: ['Новые пары', 'New pairs'],
  final: ['На взлёте', 'Final stretch'],
  migrated: ['Миграция', 'Migrated'],
};
const titles: Record<string, [string, string, string, string]> = {
  pulse: [
    'Пульс рынка',
    'Market pulse',
    'Как вымышленные проекты появляются, набирают внимание и меняются.',
    'Track the lifecycle of fictional projects in real time.',
  ],
  discover: [
    'Обзор рынка',
    'Discover',
    'Изучайте проекты: сравнивайте риски, участников и динамику.',
    'Explore projects by signals, participants and momentum.',
  ],
  trending: [
    'В тренде',
    'Trending',
    'Проекты, которые набирают внимание в симуляции.',
    'Follow momentum and shifts in the simulated market.',
  ],
  watchlist: [
    'Избранное',
    'Watchlist',
    'Сохранённые проекты, которые вы хотите изучить подробнее.',
    'Saved projects you want to examine in more detail.',
  ],
  portfolio: [
    'Портфель наблюдения',
    'Observation portfolio',
    'Сравнивайте изменения с момента добавления. Здесь нет сделок.',
    'Compare changes since observation began. No trading takes place.',
  ],
};
const compact = (v: number) => {
  if(!Number.isFinite(v))return '—';const a=Math.abs(v);if(a>=1e15)return v.toExponential(2);
  return a >= 1e9
    ? (v / 1e9).toFixed(2) + 'B'
    : a >= 1e6
      ? (v / 1e6).toFixed(2) + 'M'
      : a >= 1e3
        ? (v / 1e3).toFixed(1) + 'K'
        : Math.round(v).toLocaleString('en-US');
};
const signed = (v:number)=>!Number.isFinite(v)?'—':(v>=0?'+':'')+(Math.abs(v)>=1e8?v.toExponential(2):v.toFixed(1))+'%';
const age = (v: number, l: Lang) => {
  const t = Math.max(0, v);
  return t < 60
    ? Math.floor(t) + (l === 'ru' ? 'с' : 's')
    : t < 3600
      ? Math.floor(t / 60) + (l === 'ru' ? 'м' : 'm')
      : t < 86400
        ? Math.floor(t / 3600) + (l === 'ru' ? 'ч' : 'h')
        : Math.floor(t / 86400) + (l === 'ru' ? 'д' : 'd');
};
const keyPrice = (n: number) => !Number.isFinite(n)?'—':Math.abs(n)>=1e8?n.toExponential(3):(n >= 1 ? n.toFixed(2) : n.toPrecision(3));
const risk = (c: Coin) => Math.round(c.risk);
const StageIcon = ({ stage, size = 14 }: { stage: Stage; size?: number }) =>
  stage === 'new' ? (
    <Sparkles size={size} />
  ) : stage === 'final' ? (
    <ChevronsUp size={size} />
  ) : (
    <FlagTriangleRight size={size} />
  );
const share = (n: number) => Math.round(n) + '%';
type Sort = 'fresh' | 'volume' | 'change' | 'loss' | 'cap' | 'holders' | 'swaps' | 'live';
const sortOptions: [Sort, string, string][] = [
  ['fresh', 'Сначала новые', 'Newest first'],
  ['live', 'Живые сделки (10с)', 'Live trades (10s)'],
  ['swaps', 'По сделкам (5м)', 'By swaps (5m)'],
  ['volume', 'По объёму', 'By activity'],
  ['change', 'По росту', 'By gains'],
  ['loss', 'По падению', 'By losses'],
  ['cap', 'По капитализации', 'By market cap'],
  ['holders', 'По держателям', 'By holders'],
];
const sorter = (sort: Sort) => (a: Coin, b: Coin) =>
  (sort === 'change'
    ? b.changePct - a.changePct
    : sort==='loss'?a.changePct-b.changePct
    : sort === 'cap'
      ? b.marketCap - a.marketCap
      : sort === 'holders'
        ? b.holders - a.holders
        : sort === 'volume'
          ? b.volume - a.volume
          : sort === 'swaps'
            ? b.buys5m + b.sells5m - a.buys5m - a.sells5m
            : sort === 'live'
              ? (b.buys10s+b.sells10s)-(a.buys10s+a.sells10s)
              : b.listedAt - a.listedAt) || a.id.localeCompare(b.id);
function VirtualItems({
  items,
  h,
  render,
  table = false,
  compactMode = false,
}: {
  items: Coin[];
  h: number;
  render: (c: Coin, i: number) => ReactNode;
  table?: boolean;
  compactMode?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null),
    [size, setSize] = useState(440),
    [scroll, setScroll] = useState(0);
  useEffect(() => {
    const n = ref.current;
    if (!n) return;
    const measure = () => setSize(Math.max(80, n.clientHeight));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(n);
    return () => ro.disconnect();
  }, []);
  const first = Math.max(
      0,
      Math.min(items.length - 1, Math.floor(scroll / h) - 2),
    ),
    last = Math.min(items.length, first + Math.ceil(size / h) + 5);
  return (
    <div
      ref={ref}
      className={
        'virtual-list' +
        (table ? ' table-list' : '') +
        (compactMode ? ' compact-list' : '')
      }
      onScroll={(e) => setScroll(e.currentTarget.scrollTop)}
    >
      <div className="virtual-pad" style={{ height: items.length * h }}>
        <div className="virtual-rows" style={{ top: first * h }}>
          {items.slice(first, last).map((c, i) => (
            <div className="virtual-row" key={c.id} style={{ height: h }}>
              {render(c, first + i)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
const Card = memo(function Card({
  c,
  l,
  now,
  watch,
  portfolio,
  open,
  onWatch,
  onPortfolio,
  newsTitle,
}: {
  c: Coin;
  l: Lang;
  now: number;
  watch: boolean;
  portfolio: boolean;
  open: () => void;
  onWatch: () => void;
  onPortfolio: () => void;
  newsTitle: string;
}) {
  const ru = l === 'ru';
  const txCount = c.buys5m + c.sells5m;
  const recent = c.buys10s + c.sells10s;
  const live = now - c.lastTradeTime <= 2 && recent > 0;
  return (
    <article className="pulse-card" data-coin-id={c.id} data-creator={c.creator} data-lifecycle={c.lifecycle}>
      <div className="card-top">
        <button
          className="card-identity"
          onClick={open}
          title={(ru ? 'Исследовать ' : 'Research ') + c.name}
        >
          <CoinAvatar id={c.id} size={39} />
          <span>
            <b>
              {c.ticker}
              {c.creator==='npc'&&<span className="registry-npc-label">NPC</span>}
              {c.topic&&c.topic!=='cn'&&<TopicTag topic={c.topic} lang={l}/>}
              {c.failure&&<span className="st-context-tag" data-market-failure={c.failure.phase}>{ru?(c.failure.phase==='resolved'?'Сбой SIM':'Риск SIM'):(c.failure.phase==='resolved'?'SIM failure':'SIM risk')}</span>}
              {c.theme==='cn' && <i className="market-theme-cn" title={ru?'Вымышленная монета с китайскоязычной темой':'Fictional Chinese-language themed token'}>中文</i>}
              <ArrowUpRight size={11} />
            </b>
            <small title={c.themeName?c.name:undefined}>{c.themeName||c.name}</small>
          </span>
        </button>
        <button
          type="button"
          className={'card-star' + (watch ? ' saved' : '')}
          aria-label={
            (watch
              ? ru
                ? 'Убрать из избранного: '
                : 'Remove from watchlist: '
              : ru
                ? 'В избранное: '
                : 'Watch: ') + c.name
          }
          aria-pressed={watch}
          onClick={onWatch}
        >
          <Bookmark size={15} fill={watch ? 'currentColor' : 'none'} />
        </button>
        <button
          type="button"
          className={'card-add' + (portfolio ? ' saved' : '')}
          aria-label={
            (portfolio
              ? ru
                ? 'Убрать из портфеля: '
                : 'Remove observation: '
              : ru
                ? 'В портфель: '
                : 'Add observation: ') + c.name
          }
          aria-pressed={portfolio}
          onClick={onPortfolio}
        >
          <BriefcaseBusiness size={15} />
        </button>
      </div>
      <div className="cap-line">
        <div>
          <span className="micro-label">
            {ru ? 'КАПИТАЛИЗАЦИЯ' : 'MARKET CAP'}
          </span>
          <b>
            {compact(c.marketCap)} <i>u</i>
          </b>
        </div>
        <div className="card-trace">
          <Sparkline
            values={c.sparkline}
            positive={c.changePct >= 0}
            width={90}
            height={22}
          />
          <strong className={c.changePct >= 0 ? 'positive' : 'negative'} title={ru ? 'Изменение марки за 5 минут' : '5-minute mark change'}>
            {signed(c.changePct)}
          </strong>
        </div>
      </div>
      <div className="card-figures">
        <span title={ru ? 'Возраст проекта' : 'Project age'}>
          <Clock3 />
          {age(now - c.listedAt, l)}
        </span>
        <span title={ru ? 'Держатели' : 'Holders'}>
          <Users />
          {compact(c.holders)}
        </span>
        <span title={ru ? 'Виртуальная ликвидность' : 'Virtual liquidity'}>
          <Waves />
          {compact(c.liquidity)}
        </span>
        <span title={ru ? 'Объём свопов за 1 час, SIM' : '1-hour swap volume, SIM'}>
          <AudioLines />
          {compact(c.volume)}
        </span>
      </div>
      <div className="card-flow" aria-label={ru ? 'Свопы за 5 минут' : '5-minute swaps'}>
        <span className="flow-tag">5M</span>
        <span className="flow-count">{txCount.toLocaleString('en-US')}</span>
        <div className="flow-meter" role="img" aria-label={`${c.buys5m} ${ru ? 'покупок' : 'buys'} / ${c.sells5m} ${ru ? 'продаж' : 'sells'}`}>
          {txCount > 0 && <><i style={{flexGrow:c.buys5m}} /><b style={{flexGrow:c.sells5m}} /></>}
        </div>
        <span className="positive" title={ru ? 'Покупки' : 'Buys'}>{compact(c.buys5m)}</span>
        <span className="negative" title={ru ? 'Продажи' : 'Sells'}>{compact(c.sells5m)}</span>
        <span className="flow-volume" title={ru ? 'Объём за 5 минут, SIM' : '5-minute SIM volume'}>{compact(c.volume5m)}</span>
      </div>
      <div className="card-activity-live" aria-label={ru ? 'Фактические свопы за 10 секунд' : 'Actual swaps in the last 10 seconds'}>
        <span className={'activity-indicator ' + (live ? 'running' : recent?'recent':'idle')}><i aria-hidden="true" key={c.lastTradeTime} />{live ? 'LIVE' : recent ? '10S' : ru ? 'ТИХО' : 'QUIET'}</span>
        <span className="card-recent-count">{recent.toLocaleString('en-US')} <small>{ru ? 'сд.' : 'tx'}</small></span>
        <span className="activity-sides"><b className="positive">↑{compact(c.buys10s)}</b><b className="negative">↓{compact(c.sells10s)}</b></span>
        {c.waveActive && <span className="theme-wave" title={ru?'Вымышленная волна спроса крупных игровых участников':'Fictional large-holder demand wave'}>{ru?'ВОЛНА':'WAVE'}</span>}
        <span className="activity-last" title={ru ? 'Последняя сделка' : 'Last trade'}>{age(now-c.lastTradeTime,l)} {ru?'назад':'ago'}</span>
      </div>
      <div className="card-signals">
        <span title={ru ? 'Доля разработчика' : 'Developer share'}>
          DEV <b>{share(c.devPct)}</b>
        </span>
        <span
          title={ru ? 'Концентрация держателей' : 'Top holders concentration'}
        >
          TOP <b>{share(c.topPct)}</b>
        </span>
        <span
          title={ru ? 'Автоматические участники' : 'Automated participants'}
        >
          <Bot size={11} />
          <b>{share(c.botPct)}</b>
        </span>
        <span
          className={
            'risk-chip ' +
            (risk(c) >= 60 ? 'hot' : risk(c) >= 35 ? 'warm' : 'cool')
          }
          title={(ru ? 'Индекс риска: ' : 'Risk index: ') + risk(c)}
        >
          <ShieldAlert size={11} />
          {risk(c)}
        </span>
      </div>
      <button
        className="card-story"
        type="button"
        onClick={() => {
          if (newsTitle && c.newsIds[0]) {
            location.hash = 'news/' + encodeURIComponent(c.newsIds[0]);
          } else {
            open();
          }
        }}
        title={newsTitle || c.name}
      >
        <Newspaper size={11} />
        <span>
          {newsTitle ||
            (ru ? 'История и сигналы проекта' : 'Project history and signals')}
        </span>
        <ArrowUpRight size={10} />
      </button>
    </article>
  );
});
function QuoteTick({ value }: { value: string }) {
  const el = useRef<HTMLSpanElement>(null),
    prev = useRef(value);
  useEffect(() => {
    const n = el.current;
    if (!n || prev.current === value) return;
    prev.current = value;
    if (
      !n.animate ||
      document.documentElement.dataset.power === 'low' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const anim = n.animate(
      [
        { opacity: 0.63, transform: 'translateY(2px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 210, easing: 'ease-out' },
    );
    return () => anim.cancel();
  }, [value]);
  return (
    <span className="quote-tick" ref={el}>
      {value}
    </span>
  );
}
function MiniIndex({ coins, lang }: { coins: Coin[]; lang: Lang }) {
  const index = useMemo(() => {
    const a = coins.filter(
      (c) => c.sparkline.length > 1 && c.sparkline[0]! > 0,
    );
    if (!a.length) return [100, 100];
    const n = 24;
    return Array.from(
      { length: n },
      (_, i) =>
        (a.reduce(
          (s, c) =>
            s +
            c.sparkline[Math.floor((i * (c.sparkline.length - 1)) / (n - 1))]! /
              c.sparkline[0]!,
          0,
        ) *
          100) /
        a.length,
    );
  }, [coins]);
  const v = index[index.length - 1] ?? 100,
    ru = lang === 'ru';
  return (
    <div
      className="summary-index"
      title={
        ru
          ? 'Средняя нормированная динамика активов. База: 100.'
          : 'Equal-weight normalized price trend. Base: 100.'
      }
    >
      <div className="metric-name">
        <Activity size={13} />
        {ru ? 'ИНДЕКС РЫНКА' : 'MARKET INDEX'}
      </div>
      <div className="index-body">
        <strong>
          <QuoteTick value={v.toFixed(1)} />
        </strong>
        <span className={v >= 100 ? 'positive' : 'negative'}>
          {signed(v - 100)}
        </span>
        <div className="index-plot">
          <Sparkline
            width={130}
            height={30}
            fill
            values={index}
            positive={v >= 100}
          />
        </div>
      </div>
    </div>
  );
}
export default function Market({
  page,
  snapshot,
  liveSnapshot = snapshot,
  lang,
  watch,
  portfolio,
  open,
  toggleWatch,
  togglePortfolio,
  layout,
  wide = false,
  low,
  basis = {},
}: Props) {
  const ru = lang === 'ru',
    tr = (a: string, b: string) => (ru ? a : b);
  const [q, setQ] = useState(''),
    [view,setView]=useState<RegistryView>(page==='trending'?'trending':'all'),
    [archiveOffset,setArchiveOffset]=useState(0),
    [archiveSort,setArchiveSort]=useState<'newest'|'oldest'>('newest'),
    [sort, setSort] = useState<Sort>(page === 'trending' ? 'live' : page === 'pulse' ? 'swaps' : 'fresh'),
    [stage, setStage] = useState<Stage | 'all'>('all'),
    [severity, setSeverity] = useState<'all' | 'low' | 'high'>('all'),
    [minCap, setMinCap] = useState(''),
    [growth, setGrowth] = useState(false),
    [cnTheme,setCnTheme]=useState(false),
    [topic,setTopic]=useState<StudioTheme|'all'>('all'),
    [filterOpen, setFilterOpen] = useState(false),
    [mobileStage, setMobileStage] = useState<Stage>('new'),
    [direction, setDirection] = useState<number>(() => {
      try {
        return Number(localStorage.getItem('px:column-order')) % 3 || 0;
      } catch {
        return 0;
      }
    }),
    [held, setHeld] = useState<MarketSnapshot | null>(null);
  const filterBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!filterOpen) return;
    const down = (e: PointerEvent) => {
      if (!filterBox.current?.contains(e.target as Node)) setFilterOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFilterOpen(false);
        filterBox.current
          ?.querySelector<HTMLButtonElement>('.filter-toggle')
          ?.focus();
      }
    };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('keydown', esc);
    };
  }, [filterOpen]);
  const model = held ?? snapshot;
  const registryPage=['pulse','discover','trending'].includes(page);
  const selectedView=registryPage?view:'all';
  const board=page==='pulse'&&selectedView==='all';
  const deadView=selectedView==='dead',archivePageSize=20;
  const archiveOptions={retired:true as const,query:normalizeCoinText(q),sort:archiveSort};
  const archiveTotal=useMemo(()=>deadView?market().npcRegistryCount(archiveOptions):0,[deadView,q,archiveSort,model.seed,model.npcLaunches?.retired]);
  const archivePages=Math.max(1,Math.ceil(archiveTotal/archivePageSize)),archivePage=Math.min(archiveOffset,archivePages-1);
  // Archived pools no longer change. Only hydrate the visible page.
  const archive=useMemo(()=>deadView?market().npcRegistry(archivePageSize,archivePage*archivePageSize,archiveOptions):[],[deadView,archivePage,q,archiveSort,model.seed,model.npcLaunches?.retired]);
  useEffect(()=>{setArchiveOffset(0);},[q,archiveSort,model.seed]);
  const [watchSet, portSet] = useMemo(
    () => [new Set(watch), new Set(portfolio)],
    [watch, portfolio],
  );
  const stories = useMemo(
    () =>
      new Map(
        model.news.map((n) => [n.id, translateEngineText(n.title, lang)]),
      ),
    [model.news, lang],
  );
  const relevant = useMemo(
    () =>
      (deadView?archive:model.coins).filter((c) =>
        page === 'watchlist'
          ? watchSet.has(c.id)
          : page === 'portfolio'
            ? portSet.has(c.id)
            : true,
      ),
    [model.coins, page, watchSet, portSet,deadView,archive],
  );
  const filtered = useMemo(() => {
    const v = q.trim().toLocaleLowerCase();
    return relevant
      .filter(
        (c) =>
          registryEligible(c,selectedView,model.time) && coinMatchScore(c,v)>0 &&
          (stage === 'all' || stage === c.stage) &&
          (severity === 'all' ||
            (severity === 'high' ? risk(c) >= 60 : risk(c) < 35)) &&
          (!minCap || c.marketCap >= Number(minCap)) &&
          (!growth || c.changePct > 0) && (!cnTheme || c.theme === 'cn') && (topic==='all'||(c.topic??c.studioTheme??(c.theme==='cn'?'cn':'classic'))===topic),
      )
      .sort((a,b)=>deadView?((archiveSort==='newest'?b.listedAt-a.listedAt:a.listedAt-b.listedAt)||a.id.localeCompare(b.id)):coinMatchScore(b,v)-coinMatchScore(a,v)||sorter(sort)(a,b));
  }, [relevant, q, stage, severity, minCap, growth, cnTheme, topic, sort,selectedView,model.time,deadView,archiveSort]);
  const groups = useMemo(
    () => ({
      new: filtered.filter((c) => c.stage === 'new'),
      final: filtered.filter((c) => c.stage === 'final'),
      migrated: filtered.filter((c) => c.stage === 'migrated'),
    }),
    [filtered],
  );
  const order = stages.map(
    (_, i) => stages[((wide ? 2 - i : i) + direction) % 3]!,
  );
  const counts =
    Number(stage !== 'all') +
    Number(severity !== 'all') +
    Number(Boolean(minCap)) +
    Number(growth) + Number(cnTheme) + Number(topic!=='all');
  const reset = () => {
    setQ('');
    setStage('all');
    setSeverity('all');
    setMinCap('');
    setGrowth(false);
    setCnTheme(false);
    setTopic('all');
  };
  const rotate = () => {
    const v = (direction + 1) % 3;
    setDirection(v);
    try {
      localStorage.setItem('px:column-order', String(v));
    } catch {
      /* optional layout */
    }
  };
  const heading = titles[page] ?? titles.pulse!;
  const feedLatest = liveSnapshot.news[0],
    flags = liveSnapshot.coins.filter((c) => risk(c) >= 60).length,
    volume = liveSnapshot.coins.reduce((s, c) => s + c.volume, 0),
    liveTrades=liveSnapshot.coins.reduce((n,c)=>n+c.buys10s+c.sells10s,0);
  const tLabel = (x: Stage) => stageLabels[x][ru ? 0 : 1];
  const viewLabel=(x:RegistryView)=>({all:tr('Все','All'),new:tr('Новые пары','New pairs'),trending:tr('В тренде','Trending'),graduated:tr('Выпускники','Graduated'),gainers:tr('Лидеры роста','Top gainers'),losers:tr('Лидеры падения','Top losers'),dead:tr('Мёртвые токены','Dead tokens')})[x];
  const chooseView=(v:RegistryView)=>{setView(v);setArchiveOffset(0);setStage('all');setGrowth(false);setHeld(null);setSort(v==='gainers'?'change':v==='losers'?'loss':v==='trending'?'live':'fresh');};
  const openStart = () => {
    location.hash = 'discover';
  };
  const table = (c: Coin, n: number) => {
    const b = basis[c.id],
      observe = typeof b === 'number' && b > 0 ? (c.price / b - 1) * 100 : null;
    return (
      <article className="asset-line" data-coin-id={c.id} data-creator={c.creator} data-lifecycle={c.lifecycle}>
        <span className="asset-rank">
          {(n + 1).toString().padStart(2, '0')}
        </span>
        <button className="asset-name" onClick={() => open(c.id)}>
          <CoinAvatar id={c.id} size={32} />
          <span>
            <strong>{c.ticker}{c.creator==='npc'&&<span className="registry-npc-label">NPC</span>}{c.lifecycle==='retired'&&<span className="registry-npc-label retired">{tr('Архив','Dead')}</span>}<TopicTag topic={c.topic} lang={lang}/>{c.theme==='cn'&&<i className="market-theme-cn" title={ru?'Вымышленная китайскоязычная тема':'Fictional Chinese-language theme'}>中文</i>}</strong>
            <small title={c.themeName?c.name:undefined}>{c.themeName||c.name}</small>
          </span>
        </button>
        <span className="asset-cap">{compact(c.marketCap)}</span>
        <span className="asset-price">{keyPrice(c.price)}</span>
        <span
          className={
            'asset-change ' + (c.changePct >= 0 ? 'positive' : 'negative')
          }
        >
          {signed(c.changePct)}
        </span>
        <span className="asset-volume">{compact(c.volume)}</span>
        <span className="asset-risk">
          {c.failure&&<span className="st-context-tag" data-market-failure={c.failure.phase}>{ru?(c.failure.phase==='resolved'?'Сбой SIM':'Риск SIM'):(c.failure.phase==='resolved'?'SIM failure':'SIM risk')}</span>}
          <i
            className={
              'risk-chip ' +
              (risk(c) >= 60 ? 'hot' : risk(c) >= 35 ? 'warm' : 'cool')
            }
          >
            {risk(c)}
          </i>
        </span>
        <span className="asset-graph">
          {page === 'portfolio' && observe !== null ? (
            <b className={observe >= 0 ? 'positive' : 'negative'}>
              {signed(observe)}
            </b>
          ) : (
            <Sparkline
              values={c.sparkline}
              positive={c.changePct >= 0}
              width={66}
              height={20}
            />
          )}
        </span>
        <span className="asset-controls">
          <button
            className={watchSet.has(c.id) ? 'saved' : ''}
            onClick={() => toggleWatch(c.id)}
            aria-pressed={watchSet.has(c.id)}
            aria-label={(ru ? 'Избранное: ' : 'Watch: ') + c.name}
          >
            <Bookmark
              size={14}
              fill={watchSet.has(c.id) ? 'currentColor' : 'none'}
            />
          </button>
          <button
            className={portSet.has(c.id) ? 'saved' : ''}
            onClick={() => togglePortfolio(c.id)}
            aria-pressed={portSet.has(c.id)}
            aria-label={(ru ? 'Портфель: ' : 'Observe: ') + c.name}
          >
            <BriefcaseBusiness size={14} />
          </button>
        </span>
      </article>
    );
  };
  const empty = (stageOnly = false) => (
    <div className="market-empty">
      <Radar size={24} />
      <b>{tr('Ничего не найдено', 'No projects here')}</b>
      <p>
        {page === 'watchlist'
          ? tr(
              'Добавьте проект в избранное кнопкой закладки.',
              'Bookmark a project to see it here.',
            )
          : page === 'portfolio'
            ? tr(
                'Нажмите на портфель у проекта, чтобы записать начальную точку наблюдения.',
                'Select the portfolio icon on a project to record its starting point.',
              )
            : stageOnly
              ? tr(
                  'Новые проекты появятся по ходу симуляции.',
                  'Projects will enter as the simulation advances.',
                )
              : tr(
                  'Измените запрос или условия фильтра.',
                  'Try adjusting the query or filters.',
                )}
      </p>
      {counts || q ? (
        <button className="small-action" onClick={reset}>
          <RotateCcw size={12} />
          {tr('Сбросить', 'Reset')}
        </button>
      ) : (page === 'watchlist' || page === 'portfolio') && !stageOnly ? (
        <button className="small-action" onClick={openStart}>
          {tr('К обзору', 'Explore projects')}
          <ArrowUpRight size={13} />
        </button>
      ) : null}
    </div>
  );
  return (
    <section className={'market-page ' + (wide ? 'wide-market' : '')}>
      <div className="market-page-head">
        <div className="market-title">
          <div className="section-code">
            <i />
            PULSEX LAB <span>/</span>{' '}
            {page === 'pulse'
              ? '01'
              : page === 'discover'
                ? '02'
                : page === 'trending'
                  ? '03'
                  : page === 'watchlist'
                    ? '04'
                    : '05'}
          </div>
          <h1>{heading[ru ? 0 : 1]}</h1>
          <p>{heading[ru ? 2 : 3]}</p>
        </div>
        <div
          className="market-clock"
          title={tr('Время внутри игры', 'In-game time')}
        >
          <span>
            <Clock3 size={12} />
            {tr('ВРЕМЯ СЕССИИ', 'SESSION CLOCK')}
          </span>
          <b>
            {new Date(snapshot.time * 1000).toISOString().slice(11, 19)}{' '}
            <small>UTC</small>
          </b>
        </div>
      </div>
      {["pulse","discover","trending"].includes(page)&&<FeaturedLaunch snapshot={liveSnapshot} lang={lang} open={open} eligible={counts||q?new Set(filtered.map(c=>c.id)):undefined}/>}
      {['pulse','discover','trending'].includes(page)&&<PopulationSummary snapshot={liveSnapshot} lang={lang}/>}
      <div className="market-summary">
        <MiniIndex coins={liveSnapshot.coins} lang={lang} />
        <div className="summary-cell">
          <span className="metric-name">
            <Layers2 size={13} />
            {tr('ПРОЕКТЫ', 'PROJECTS')}
          </span>
          <strong>{liveSnapshot.coins.length.toLocaleString('en-US')}</strong>
          <span className="market-live-total" title={tr('Фактические сделки всех открытых проектов за 10 секунд','Actual trades across active projects over 10 seconds')}><i aria-hidden="true" /> <QuoteTick value={compact(liveTrades)} /> {tr('сд. / 10с','tx / 10s')}</span>
        </div>
        <div className="summary-cell">
          <span className="metric-name">
            <AudioLines size={13} />
            {tr('ОБЪЁМ 1Ч', '1H SWAP VOL.')}
          </span>
          <strong>
            <QuoteTick value={compact(volume)} /> <small>u</small>
          </strong>
        </div>
        <div className="summary-cell alert-cell">
          <span className="metric-name">
            <ShieldAlert size={13} />
            {tr('ВЫСОКИЙ РИСК', 'HIGH RISK')}
          </span>
          <strong>
            {flags} <i className="signal-stripe" aria-hidden="true" />
          </strong>
        </div>
      </div>
      {feedLatest && (
        <button
          type="button"
          className="bulletin"
          onClick={() => {
            location.hash = 'news/' + encodeURIComponent(feedLatest.id);
          }}
        >
          <span className="bulletin-tag">
            <Radio size={13} />
            {tr('ИГРОВОЙ ЭФИР', 'FICTION WIRE')}
          </span>
          <b>{feedLatest.author}</b>
          <span className="bulletin-title">
            {translateEngineText(feedLatest.title, lang)}
          </span>
          <ArrowUpRight size={13} />
        </button>
      )}
      {registryPage&&<section className="registry-nav">
        <nav role="group" aria-label={tr('Разделы виртуального рынка','Virtual market segments')}>{registryViews.map(v=><button type="button" key={v} data-testid={'market-registry-view-'+v} aria-pressed={selectedView===v} onClick={()=>chooseView(v)}>{viewLabel(v)}</button>)}</nav>
        {liveSnapshot.npcLaunches&&<div className="registry-meta" data-testid="npc-launch-summary" data-total={liveSnapshot.npcLaunches.total} data-active={liveSnapshot.npcLaunches.active} data-retired={liveSnapshot.npcLaunches.retired}><Bot size={13}/><span>{tr('Выпуски NPC','NPC launches')}: <b>{compact(liveSnapshot.npcLaunches.total)}</b> · {tr('Активные','Active')} <b>{compact(liveSnapshot.npcLaunches.active)}</b> · {tr('Архив','Retired')} <b>{compact(liveSnapshot.npcLaunches.retired)}</b></span><small>SIM</small></div>}
      </section>}
      {deadView&&<p className="registry-explainer">{tr('Архив завершённых запусков NPC. Без поиска доступна полная история; по названию и тикеру поиск охватывает последние 5 000 запусков, по точному ID — весь архив. Остальные фильтры применяются к текущей странице.','Archive of retired NPC launches. Browse all history, search names and tickers within the latest 5,000 launches, or resolve an exact ID across the entire archive. Other filters apply to the current page.')}</p>}
      <div className="market-tools">
        <label className="market-search">
          <Search size={14} />
          <input
            aria-label={tr(
              'Фильтр по названию или тикеру',
              'Filter by name or ticker',
            )}
            placeholder={tr('Название или тикер', 'Name or ticker')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {q && (
            <button
              onClick={() => setQ('')}
              aria-label={tr('Очистить поиск', 'Clear search')}
            >
              <X size={12} />
            </button>
          )}
        </label>
        <div className="filter-anchor" ref={filterBox}>
          <button
            type="button"
            className={
              'tool-control filter-toggle ' +
              (counts || filterOpen ? 'active' : '')
            }
            aria-expanded={filterOpen}
            onClick={() => setFilterOpen(!filterOpen)}
          >
            <ListFilter size={15} />
            <span>{tr('Фильтры', 'Filters')}</span>
            {counts > 0 && <b>{counts}</b>}
          </button>
          {filterOpen && (
            <div className="filter-sheet">
              <div className="filter-cap">
                <strong>{tr('Условия отбора', 'Filter projects')}</strong>
                <button
                  className="icon-btn"
                  onClick={() => setFilterOpen(false)}
                  aria-label={tr('Закрыть', 'Close')}
                >
                  <X size={14} />
                </button>
              </div>
              <label>
                {tr('Стадия', 'Stage')}
                <select
                  value={stage}
                  onChange={(e) => {
                    setStage(e.target.value as Stage | 'all');
                    if (e.target.value !== 'all')
                      setMobileStage(e.target.value as Stage);
                  }}
                >
                  <option value="all">{tr('Все стадии', 'All stages')}</option>
                  {stages.map((s) => (
                    <option key={s} value={s}>
                      {tLabel(s)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {tr('Индекс риска', 'Risk index')}
                <select
                  value={severity}
                  onChange={(e) =>
                    setSeverity(e.target.value as typeof severity)
                  }
                >
                  <option value="all">{tr('Любой', 'Any')}</option>
                  <option value="low">{tr('Низкий', 'Low')} · &lt;35</option>
                  <option value="high">{tr('Высокий', 'High')} · ≥60</option>
                </select>
              </label>
              <label>
                {tr('Минимальная капитализация (u)', 'Minimum market cap (u)')}
                <input
                  type="number"
                  min="0"
                  step="1000"
                  inputMode="numeric"
                  value={minCap}
                  onChange={(e) => setMinCap(e.target.value)}
                />
              </label>
              <label className="filter-check">
                <input
                  type="checkbox"
                  checked={growth}
                  onChange={(e) => setGrowth(e.target.checked)}
                />
                {tr('Только положительная динамика', 'Positive change only')}
              </label>
              <label>{tr('Контекст NPC','NPC topic')}<select data-testid="market-topic-filter" value={topic} onChange={e=>setTopic(e.target.value as StudioTheme|'all')}><option value="all">{tr('Все темы','All topics')}</option>{Object.keys(studioThemes).map(k=><option key={k} value={k}>{themeLabel(k as StudioTheme,lang)}</option>)}</select></label>
              <label className="filter-theme"><input type="checkbox" checked={cnTheme} onChange={e=>setCnTheme(e.target.checked)} />{tr('Китайскоязычные мем-темы', 'Chinese-language meme themes')}</label>
              <div className="filter-end">
                <button className="small-action" onClick={reset}>
                  <RotateCcw size={12} />
                  {tr('Сбросить', 'Reset')}
                </button>
                <button
                  className="small-action apply"
                  onClick={() => setFilterOpen(false)}
                >
                  <Check size={12} />
                  {tr('Готово', 'Done')}
                </button>
              </div>
            </div>
          )}
        </div>
        <label className="sort-control">
          <ArrowDownUp size={14} />
          <select
            aria-label={tr('Сортировка', 'Sort order')}
            value={deadView?archiveSort:sort}
            onChange={(e) => deadView?setArchiveSort(e.target.value as 'newest'|'oldest'):setSort(e.target.value as Sort)}
          >
            {(deadView?([['newest','Сначала новые','Newest first'],['oldest','Сначала старые','Oldest first']] as const):sortOptions).map(([v, r, e]) => (
              <option key={v} value={v}>
                {ru ? r : e}
              </option>
            ))}
          </select>
          <ChevronDown size={11} />
        </label>
        <div className="board-hint">
          {held ? (
            <>
              <Pause size={11} />
              {tr('Список на паузе', 'List paused')}
            </>
          ) : (
            <>
              <CircleDot size={11} />
              {tr('Снимок рынка', 'Market snapshot')}
            </>
          )}
        </div>
        {board && (
          <button
            type="button"
            className="layout-cycle"
            onClick={rotate}
            title={tr('Поменять порядок колонок', 'Rotate column order')}
            aria-label={tr('Поменять порядок колонок', 'Rotate column order')}
          >
            <Layers2 size={14} />
          </button>
        )}
      </div>
      {board ? (
        <>
          <div
            className="stage-tabs"
            role="group"
            aria-label={tr('Стадия на экране', 'Visible stage')}
          >
            {order.map((s) => (
              <button
                key={s}
                className={
                  'stage-' + s + (mobileStage === s ? ' selected' : '')
                }
                aria-pressed={mobileStage === s}
                onClick={() => setMobileStage(s)}
              >
                <StageIcon stage={s} size={12} />
                {tLabel(s)}
                <small>{groups[s].length}</small>
              </button>
            ))}
          </div>
          <div
            className={
              'pulse-board ' + (layout === 'compact' ? 'tight-board' : '')
            }
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse' && model.coins.length)
                setHeld(snapshot);
            }}
            onPointerLeave={() => setHeld(null)}
          >
            {order.map((s) => (
              <section
                className={
                  'board-column stage-' +
                  s +
                  (mobileStage === s ? ' mobile-on' : '')
                }
                key={s}
              >
                <header className="column-head">
                  <span className="column-symbol">
                    <StageIcon stage={s} />
                  </span>
                  <h2>{tLabel(s)}</h2>
                  <b>{groups[s].length}</b>
                  <span className="signal-dot" aria-hidden="true" />
                </header>
                {groups[s].length ? (
                  <VirtualItems
                    items={groups[s]}
                    h={layout === 'compact' ? 193 : 210}
                    compactMode={layout === 'compact'}
                    render={(c) => (
                      <Card
                        c={c}
                        l={lang}
                        now={model.time}
                        watch={watchSet.has(c.id)}
                        portfolio={portSet.has(c.id)}
                        open={() => open(c.id)}
                        onWatch={() => toggleWatch(c.id)}
                        onPortfolio={() => togglePortfolio(c.id)}
                        newsTitle={stories.get(c.newsIds[0] ?? '') ?? ''}
                      />
                    )}
                  />
                ) : (
                  empty(true)
                )}
              </section>
            ))}
          </div>
        </>
      ) : (
        <section className="market-table">
          <div className="table-caption">
            <span>
              <Filter size={14} />
              {tr('Проекты', 'Projects')}
            </span>
            <b>{deadView?archiveTotal:filtered.length}</b>
            <small>SIM / U</small>
          </div>
          <div className="table-heading asset-line">
            <span className="asset-rank">#</span>
            <span>{tr('Проект', 'Project')}</span>
            <span className="asset-cap">{tr('Кап.', 'M.Cap')}</span>
            <span className="asset-price">{tr('Цена', 'Price')}</span>
            <span className="asset-change">Δ %</span>
            <span className="asset-volume">{tr('Объём', 'Activity')}</span>
            <span className="asset-risk">{tr('Риск', 'Risk')}</span>
            <span className="asset-graph">
              {page === 'portfolio'
                ? tr('С начала', 'Observed Δ')
                : tr('Тренд', 'Trend')}
            </span>
            <span />
          </div>
          {filtered.length ? (
            <VirtualItems
              table
              items={filtered}
              h={layout === 'compact' ? 48 : 58}
              render={(c,n)=>table(c,n+(deadView?archivePage*archivePageSize:0))}
            />
          ) : (
            empty()
          )}
          {deadView&&archivePages>1&&<div className="registry-pagination"><button data-testid="registry-prev" disabled={archivePage===0} onClick={()=>setArchiveOffset(archivePage-1)}>{tr('Назад','Previous')}</button><span data-testid="registry-page" data-total={archiveTotal}>{archivePage+1} / {archivePages}</span><button data-testid="registry-next" disabled={archivePage===archivePages-1} onClick={()=>setArchiveOffset(archivePage+1)}>{tr('Далее','Next')}</button></div>}
        </section>
      )}
      <div className="market-foot">
        <span>
          <Eye size={12} />
          {tr('Только наблюдение', 'Observation only')}
        </span>
        <span>u = {tr('условная единица', 'simulation unit')}</span>
      </div>
      <details className="metric-guide">
        <summary>
          <Info size={12} />
          {tr('Как читать показатели', 'Metric guide')}
          <ChevronDown size={11} />
        </summary>
        <dl>
          <dt>
            {tr('Капитализация и ликвидность', 'Market cap and liquidity')}
          </dt>
          <dd>
            {tr(
              'Капитализация равна игровой цене, умноженной на условный объём выпуска. Ликвидность описывает глубину вымышленного рынка. Ни одну из этих величин нельзя вывести.',
              'Market cap is the simulated price times fictional supply. Liquidity represents the depth of the fictional market. Neither can be withdrawn.',
            )}
          </dd>
          <dt>DEV / TOP / BOT</dt>
          <dd>
            {tr(
              'Доли разработчика, крупнейших держателей и автоматической активности NPC. Сравнивайте их между проектами и проверяйте хронологию в карточке.',
              'Developer share, large-holder concentration and automated NPC activity. Compare projects and cross-check their timelines.',
            )}
          </dd>
          <dt>{tr('Риск', 'Risk')} · 0–100</dt>
          <dd>
            {tr(
              'Сводный игровой сигнал: от 60 — повышенный риск. Это не доказательство обмана. Сверяйте сообщения независимых источников и поведение участников.',
              'A composite simulation signal. Scores of 60 or more are elevated, not proof of fraud. Compare independent reports and participant behavior.',
            )}
          </dd>
        </dl>
      </details>
      {low && (
        <span className="sr-only">
          {tr('Режим слабого устройства', 'Low-power mode')}
        </span>
      )}
    </section>
  );
}
