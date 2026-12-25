import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, ArrowDownUp, BarChart3, CandlestickChart, ChartNoAxesCombined,
  Expand, Flag, Minimize2, ScanLine, Crosshair,
} from 'lucide-react';
import {
  CandlestickSeries, ColorType, CrosshairMode, PriceScaleMode, createChart, createSeriesMarkers,
  HistogramSeries, LineSeries, LineStyle, type IChartApi, type ISeriesApi,
  type ISeriesMarkersPluginApi, type SeriesMarker, type Time, type UTCTimestamp,
} from 'lightweight-charts';
import { TIMEFRAMES, type Timeframe, type Candle, type MarketEvent, type MarketPrint } from '@engine';
import { minPriceStep, priceText, scaledCandle, syncCandles, type ChartMetric } from './chart-series';
import './market-chart.css';

type Props = {
  coinId: string;
  contextId?: string;
  candles: Candle[];
  events: MarketEvent[];
  fills: MarketPrint[];
  activity?: {buys:number;sells:number};
  waveActive?: boolean;
  timeframe: Timeframe;
  onTimeframe: (v: Timeframe) => void;
  language: 'ru' | 'en';
  price: number;
  supply: number;
  ticker: string;
  lowPower?: boolean;
  onEvent?: (event: MarketEvent) => void;
  onFill?: (fill: MarketPrint) => void;
};
type Chart = {
  api: IChartApi;
  candles: ISeriesApi<'Candlestick'>;
  line: ISeriesApi<'Line'>;
  volume: ISeriesApi<'Histogram'>;
  marks: ISeriesMarkersPluginApi<Time>;
  lineMarks: ISeriesMarkersPluginApi<Time>;
};
type MarkerTarget = { type: 'event'; event: MarketEvent } | { type: 'trade'; fill: MarketPrint };
const up = '#24D69A', down = '#FF5263', ink = '#8798FF';
const period: Record<Timeframe, number> = {
  '1S': 1, '5S': 5, '15S': 15, '30S': 30, '1M': 60, '5M': 300, '15M': 900,
  '1H': 3600, '4H': 14400, '1D': 86400,
};
const epoch = (n: number) => n as UTCTimestamp;
const bucket = (t: number, tf: Timeframe) => Math.floor(t / period[tf]) * period[tf];
const volumeText = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });

export default function MarketChart({
  coinId, contextId = '', candles, events, fills, activity, waveActive = false, timeframe, onTimeframe, language, price, supply, ticker,
  lowPower = false, onEvent, onFill,
}: Props) {
  const ru = language === 'ru';
  const outer = useRef<HTMLElement>(null), mount = useRef<HTMLDivElement>(null);
  const chart = useRef<Chart | null>(null);
  const rendered = useRef<{ key: string; metric: ChartMetric; supply: number; rows: Candle[] } | null>(null);
  const prices = useRef(new Map<number, Candle>());
  const listener = useRef({ onEvent, onFill });
  const markerTargets = useRef(new Map<string, MarkerTarget>());
  const markerSignature = useRef('');
  const [mode, setMode] = useState<'candles' | 'line'>('candles');
  const [metric, setMetric] = useState<ChartMetric>('price');
  const [log, setLog] = useState(true), [volume, setVolume] = useState(true);
  const [showEvents, setShowEvents] = useState(true), [showTrades, setShowTrades] = useState(true);
  const [full, setFull] = useState(false), [hoverTime, setHoverTime] = useState<number | null>(null);
  const [following, setFollowing] = useState(true);
  const key = contextId + '/' + coinId + '/' + timeframe;
  const recent = candles.at(-1), stats = hoverTime === null ? recent : (candles.find(x => x.time === hoverTime) ?? prices.current.get(hoverTime) ?? recent);
  const scaledStats = stats ? scaledCandle(stats, metric, supply) : undefined;
  const priorClose=candles.at(-2)?.close??recent?.open??price;
  const direction=price>priorClose?'up':price<priorClose?'down':'same';
  const displayPrice = metric === 'marketCap' ? price * supply : price;
  const minMove = minPriceStep(displayPrice);
  const labels = useMemo(() => ({
    candle: ru ? 'Свечи' : 'Candles', line: ru ? 'Линия' : 'Line',
    volume: ru ? 'Объём' : 'Volume', events: ru ? 'События' : 'Events',
    chart: ru ? 'Интерактивный график' : 'Interactive chart',
    trades: ru ? 'Метки сделок' : 'Trade markers', marketCap: ru ? 'Капитализация' : 'Market cap',
    price: ru ? 'Цена' : 'Price', live: ru ? 'К текущей свече' : 'Follow live candle',
  }), [ru]);
  useEffect(() => { listener.current = { onEvent, onFill }; }, [onEvent, onFill]);

  // One chart for the component lifetime. Never remount on each change of price,
  // interval, precision, language or coin. Chart copyright link is rendered below.
  useEffect(() => {
    const host = mount.current;
    if (!host) return;
    const api = createChart(host, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: '#101216' }, textColor: '#9298a7',
        fontFamily: '"JetBrains Mono Variable",ui-monospace,monospace', fontSize: 10,
        attributionLogo: false,
        panes: { separatorColor: '#2b2e38', separatorHoverColor: '#45495c', enableResize: true },
      },
      grid: { vertLines: { color: '#1a1d24' }, horzLines: { color: '#1d2027' } },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: '#8798ff80', labelBackgroundColor: '#343952', style: LineStyle.Dashed },
        horzLine: { color: '#8798ff80', labelBackgroundColor: '#343952', style: LineStyle.Dashed },
      },
      rightPriceScale: { borderColor: '#272a33', mode: PriceScaleMode.Logarithmic, scaleMargins: { top: 0.12, bottom: 0.09 } },
      timeScale: { timeVisible: true, secondsVisible: true, borderColor: '#272a33', rightOffset: 3, fixRightEdge: false },
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
      handleScale: { pinch: true, mouseWheel: true, axisPressedMouseMove: true },
    });
    const candleSeries = api.addSeries(CandlestickSeries, {
      upColor: up, downColor: down, borderVisible: false, wickUpColor: up, wickDownColor: down,
      priceLineColor: ink, priceLineStyle: LineStyle.Dashed,
    });
    const lineSeries = api.addSeries(LineSeries, {
      color: ink, lineWidth: 2, crosshairMarkerRadius: 3, visible: false,
      priceLineColor: ink, priceLineStyle: LineStyle.Dashed,
    });
    const volumeSeries = api.addSeries(HistogramSeries, {
      priceScaleId: 'right', priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false, base: 0,
    }, 1);
    api.panes()[0].setStretchFactor(4);
    api.panes()[1].setStretchFactor(1);
    api.priceScale('right', 1).applyOptions({ mode: PriceScaleMode.Normal, borderColor: '#272a33', scaleMargins: { top: .1, bottom: 0 }, visible: true });
    chart.current = { api, candles: candleSeries, line: lineSeries, volume: volumeSeries,
      marks: createSeriesMarkers(candleSeries, []), lineMarks: createSeriesMarkers(lineSeries, []) };
    api.subscribeCrosshairMove(p => setHoverTime(typeof p.time === 'number' ? p.time : null));
    api.subscribeClick(p => {
      const markerId = p.hoveredInfo?.objectId ?? p.hoveredObjectId;
      if (typeof markerId !== 'string') return;
      const target = markerTargets.current.get(markerId);
      if (target?.type === 'event') listener.current.onEvent?.(target.event);
      else if (target?.type === 'trade') listener.current.onFill?.(target.fill);
    });
    const updateFollowing = () => setFollowing(api.timeScale().scrollPosition() >= -1);
    api.timeScale().subscribeVisibleLogicalRangeChange(updateFollowing);
    rendered.current = null;
    markerSignature.current = '';
    return () => { chart.current = null; rendered.current = null; api.remove(); };
  }, []);
  useEffect(() => {
    const c = chart.current;
    if (!c) return;
    c.api.applyOptions({ localization: { locale: ru ? 'ru-RU' : 'en-US' } });
  }, [ru]);
  useEffect(() => {
    const c = chart.current;
    if (!c) return;
    const priceFormat = { type: 'custom' as const, minMove, formatter: (p: number) => priceText(p, metric) };
    c.candles.applyOptions({ priceFormat });
    c.line.applyOptions({ priceFormat });
  }, [minMove, metric]);
  useEffect(() => {
    const c = chart.current;
    c?.api.priceScale('right').applyOptions({ mode: log ? PriceScaleMode.Logarithmic : PriceScaleMode.Normal });
  }, [log]);
  useEffect(() => {
    const c = chart.current;
    c?.candles.applyOptions({ visible: mode === 'candles' });
    c?.line.applyOptions({ visible: mode === 'line' });
  }, [mode]);
  useEffect(() => { chart.current?.api.panes()[1]?.setVisible(volume); }, [volume]);
  useEffect(() => { chart.current?.api.timeScale().applyOptions({ secondsVisible: period[timeframe] < 60, timeVisible: period[timeframe] < 86400 }); }, [timeframe]);
  useEffect(() => {
    const c = chart.current;
    if (!c) return;
    const p = rendered.current;
    const timelineChanged = !p || p.key !== key;
    const revalue = !p || p.metric !== metric || p.supply !== supply;
    const timeScale = c.api.timeScale();
    const range = timeScale.getVisibleLogicalRange();
    const visibleTime = timeScale.getVisibleRange();
    const atLive = timeScale.scrollPosition() >= -1;
    const plan = syncCandles(timelineChanged || revalue ? [] : (p?.rows || []), candles, lowPower ? 320 : 600);
    const candle = (x: Candle) => {
      const b = scaledCandle(x, metric, supply);
      return { time: epoch(x.time), open: b.open, high: b.high, low: b.low, close: b.close };
    };
    const line = (x: Candle) => ({ time: epoch(x.time), value: scaledCandle(x, metric, supply).close });
    const bar = (x: Candle) => ({ time: epoch(x.time), value: x.volume,
      color: x.volume === 0 ? '#343841' : x.close >= x.open ? '#219477ad' : '#c64d58ad' });
    if (plan.replace) {
      c.marks.setMarkers([]); c.lineMarks.setMarkers([]); markerSignature.current = '';
      c.candles.setData(plan.rows.map(candle)); c.line.setData(plan.rows.map(line)); c.volume.setData(plan.rows.map(bar));
      if (plan.rows.length) {
        const overlaps = visibleTime && typeof visibleTime.from === 'number' && typeof visibleTime.to === 'number' && visibleTime.from <= plan.rows.at(-1)!.time && visibleTime.to >= plan.rows[0].time;
        if (timelineChanged || !range || !overlaps) {
          timeScale.setVisibleLogicalRange({ from: Math.max(-2, plan.rows.length - (lowPower ? 48 : 78)), to: plan.rows.length + 2 });
        } else if (atLive) {
          const span = range.to - range.from;
          timeScale.setVisibleLogicalRange({ from: plan.rows.length + 2 - span, to: plan.rows.length + 2 });
        } else if (visibleTime) {
          timeScale.setVisibleRange(visibleTime);
        }
      }
      if (timelineChanged || !revalue) setHoverTime(null);
    } else {
      // Each swap-driven update finalizes the previous bar before inserting a new
      // second. Keep an older bounded buffer to avoid flicker during rolling windows.
      for (const x of plan.updates) {
        c.candles.update(candle(x)); c.line.update(line(x)); c.volume.update(bar(x));
      }
    }
    rendered.current = { key, metric, supply, rows: plan.rows };
    prices.current = new Map(plan.rows.map(x => [x.time, x]));
  }, [candles, key, metric, supply, lowPower]);

  useEffect(() => {
    const c = chart.current;
    if (!c) return;
    const stamps = new Set((rendered.current?.rows || []).map(x => x.time));
    const targets = new Map<string, MarkerTarget>();
    const symbols: SeriesMarker<Time>[] = [];
    if (showEvents) {
      const grouped = new Map<number, MarketEvent>();
      for (const e of [...events].sort((a,b) => a.time-b.time)) {
        const t = bucket(e.time, timeframe);
        if (stamps.has(t)&&(!/^(sn|sw)-/.test(grouped.get(t)?.newsId??'')||/^(sn|sw)-/.test(e.newsId??''))) grouped.set(t,e);
      }
      for (const [t,e] of grouped) {
        const id = 'event:' + e.id;
        targets.set(id, { type: 'event', event: e });
        symbols.push({ id, time: epoch(t), position: 'aboveBar', color: e.kind === 'signal' || e.kind === 'resolution' ? '#f5b879' : ink, shape: 'circle', size: .65, ...(e.newsId?.startsWith('sw-')?{text:'W',color:'#c7a8ff'}:e.newsId?.startsWith('sn-')?{text:'S',color:'#b0bdff'}:{}) });
      }
    }
    if (showTrades) {
      // Group actual prints by bucket and side. Dense NPC flow stays legible, with
      // the player's own swaps visibly separate. No generated/decorative arrows.
      const grouped = new Map<string, { t:number; fill:MarketPrint; count:number }>();
      for (const f of [...fills].sort((a,b) => a.time-b.time || a.seq-b.seq)) {
        const t = bucket(f.time, timeframe);
        if (!stamps.has(t)) continue;
        const id = `trade:${t}:${f.side}:${f.source}:${f.wave?'wave':'normal'}`;
        const existing = grouped.get(id);
        grouped.set(id,{ t, fill: f, count: (existing?.count || 0) + 1 });
      }
      const entries = [...grouped.entries()];
      const npc = entries.filter(([,g]) => g.fill.source !== 'player').slice(lowPower ? -24 : -48);
      const player = entries.filter(([,g]) => g.fill.source === 'player').slice(-36);
      for (const [id,g] of [...npc,...player]) {
        const f = g.fill, buy = f.side === 'buy', own = f.source === 'player';
        targets.set(id, { type: 'trade', fill: f });
        symbols.push({ id, time: epoch(g.t), position: buy ? 'belowBar' : 'aboveBar',
          color: own ? (buy ? '#70edc4' : '#ff9eae') : buy ? '#239878' : '#b94f5a',
          shape: buy ? 'arrowUp' : 'arrowDown', size: own ? 1.15 : f.wave ? .9 : .62,
          text: own ? (buy ? 'B' : 'S') + (g.count > 1 ? '×' + g.count : '') : f.wave ? 'W' : '', });
      }
    }
    symbols.sort((a,b) => Number(a.time)-Number(b.time) || String(a.id).localeCompare(String(b.id)));
    markerTargets.current = targets;
    const chartNode = outer.current;
    if (chartNode) {
      chartNode.dataset.studioMarkers=String([...targets.values()].filter(x=>x.type==='event'&&/^(sn|sw)-/.test(x.event.newsId??'')).length);
      chartNode.dataset.scenarioMarkers=String([...targets.values()].filter(x=>x.type==='event'&&x.event.newsId?.startsWith('sw-')).length);
      chartNode.dataset.tradeMarkers = String([...targets.values()].filter(x => x.type === 'trade').length);
      chartNode.dataset.playerMarkers = String([...targets.values()].filter(x => x.type === 'trade' && x.fill.source === 'player').length);
    }
    const signature = mode + '/' + JSON.stringify(symbols);
    if (markerSignature.current === signature) return;
    c.marks.setMarkers(mode === 'candles' ? symbols : []);
    c.lineMarks.setMarkers(mode === 'line' ? symbols : []);
    markerSignature.current = signature;
  }, [candles, events, fills, timeframe, showEvents, showTrades, mode, metric, supply, key, lowPower]);

  useEffect(() => {
    const on = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  useEffect(() => {
    if (!full) return;
    const esc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
        setFull(false);
      }
    };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [full]);
  const toggleFull = async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {}); setFull(false);
    } else if (full) setFull(false);
    else {
      setFull(true);
      try { await outer.current?.requestFullscreen?.(); } catch { /* CSS fallback for mobile */ }
    }
  };
  return (
    <section className={'px-chart' + (full ? ' px-chart--full' : '')} ref={outer} aria-label={labels.chart} data-metric={metric}>
      <div className="px-chart-tools">
        <div className="px-chart-periods" aria-label={ru ? 'Интервал' : 'Timeframe'}>
          {TIMEFRAMES.map(t => <button type="button" key={t} aria-pressed={t === timeframe} onClick={() => onTimeframe(t)}>{t}</button>)}
        </div>
        <div className="px-chart-switches">
          <button type="button" title={labels.candle} aria-label={labels.candle} aria-pressed={mode === 'candles'} onClick={() => setMode('candles')}><CandlestickChart /></button>
          <button type="button" title={labels.line} aria-label={labels.line} aria-pressed={mode === 'line'} onClick={() => setMode('line')}><ChartNoAxesCombined /></button>
          <button type="button" title={labels.volume} aria-label={labels.volume} aria-pressed={volume} onClick={() => setVolume(!volume)}><BarChart3 /></button>
          <button type="button" title={labels.events} aria-label={labels.events} aria-pressed={showEvents} onClick={() => setShowEvents(!showEvents)}><Flag /></button>
          <button type="button" title={ru ? 'Вписать график' : 'Fit chart'} aria-label={ru ? 'Вписать график' : 'Fit chart'} onClick={() => chart.current?.api.timeScale().fitContent()}><ScanLine /></button>
          <button type="button" title={ru ? 'Полный экран' : 'Fullscreen'} aria-label={ru ? 'Полный экран' : 'Fullscreen'} onClick={() => void toggleFull()}>{full ? <Minimize2 /> : <Expand />}</button>
        </div>
      </div>
      <div className="px-chart-secondary">
        <div className="px-chart-metrics" role="group" aria-label={ru ? 'Единицы графика' : 'Chart metric'}>
          <button aria-pressed={metric === 'price'} onClick={() => setMetric('price')}>{labels.price}</button>
          <button aria-pressed={metric === 'marketCap'} onClick={() => setMetric('marketCap')}>{labels.marketCap}</button>
        </div>
        <div className="px-chart-more">
          <button type="button" title={labels.trades} aria-label={labels.trades} aria-pressed={showTrades} onClick={() => setShowTrades(!showTrades)}><ArrowDownUp /></button>
          <button type="button" aria-label={ru ? 'Логарифмическая шкала' : 'Logarithmic scale'} aria-pressed={log} onClick={() => setLog(!log)}>{log ? 'LOG' : 'LIN'}</button>
          <button type="button" className={following ? 'px-chart-follow' : ''} title={labels.live} aria-label={labels.live} aria-pressed={following} onClick={() => chart.current?.api.timeScale().scrollToRealTime()}><Crosshair /> LIVE</button>
        </div>
      </div>
      <div className="px-chart-quote">
        <Activity size={13} /><strong>{ticker}</strong><span> / SIM</span>
        <span className="px-chart-interval">{timeframe} · {metric === 'marketCap' ? 'MC' : 'AMM'} · {log ? 'LOG' : 'LIN'}</span>
        <strong className="px-chart-mark" data-direction={direction} data-testid="chart-mark" data-mark={displayPrice} title={ru ? 'Текущая марка пула · не средняя цена исполнения' : 'Current pool mark · not average execution price'}>{priceText(displayPrice, metric)}</strong>
        {activity&&<span data-testid="chart-flow-count" className="px-chart-flow-count"><i className={activity.buys+activity.sells?'active':''}/><b>{activity.buys+activity.sells}</b> {ru?'своп. / 10с':'swaps / 10s'}</span>}
        {waveActive&&<span className="px-chart-wave" data-testid="wave-active" title={ru?'Вымышленное событие спроса, отмеченное моделью. Не торговый сигнал.':'Fictional demand event flagged by the model. Not a trading signal.'}>{ru?'ВСПЛЕСК СПРОСА':'DEMAND WAVE'} · SIM</span>}
        {scaledStats && <div className="px-ohlc" data-testid="chart-ohlcv" data-open={scaledStats.open} data-high={scaledStats.high} data-low={scaledStats.low} data-close={scaledStats.close} data-volume={scaledStats.volume}>
          {(['open','high','low','close'] as const).map(f => <span key={f}>{f[0].toUpperCase()} <b>{priceText(scaledStats[f], metric)}</b></span>)}
          <span>V <b>{volumeText.format(scaledStats.volume)}</b></span>
          {scaledStats.volume === 0 && <span className="px-no-fills">{ru ? 'Нет свопов' : 'No swaps'}</span>}
        </div>}
      </div>
      <div className="px-chart-canvas" ref={mount} role="img" aria-label={labels.chart + ' ' + ticker + (recent ? ' ' + priceText(recent.close) : '')} />
      {!candles.length && <div className="px-chart-empty">{ru ? 'Для этого момента пока нет свечей.' : 'No candles at this point in the simulation.'}</div>}
      <div className="px-chart-legend">
        <span><i className="px-marker-buy" />{ru ? 'Покупки' : 'Buys'}</span>
        <span><i className="px-marker-sell" />{ru ? 'Продажи' : 'Sells'}</span>
        <span><b>B/S</b>{ru ? 'Игрок' : 'Player'}</span>{fills.some(f=>f.wave)&&<span><b>W</b>{ru?'Своп во время всплеска':'Demand-wave swap'}</span>}
        <span>{ru ? 'OHLC — марка AMM · объём — сумма свопов SIM' : 'OHLC — AMM mark · volume — SIM swap notional'}</span>
      </div>
      <footer className="px-chart-credit"><span>{ru ? 'Вымышленные сделки · не рыночные котировки' : 'Fictional swaps · not market quotes'} · UTC</span>
        <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer">TradingView Lightweight Charts™ · © 2025 TradingView, Inc. ↗</a></footer>
    </section>
  );
}
