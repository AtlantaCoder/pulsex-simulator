import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  CandlestickChart,
  ChartNoAxesCombined,
  Expand,
  Flag,
  Minimize2,
  ScanLine,
} from 'lucide-react';
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  PriceScaleMode,
  createChart,
  createSeriesMarkers,
  HistogramSeries,
  LineSeries,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type SeriesMarker,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import {
  TIMEFRAMES,
  type Timeframe,
  type Candle,
  type MarketEvent,
} from '@engine';
import './market-chart.css';
type Props = {
  candles: Candle[];
  events: MarketEvent[];
  timeframe: Timeframe;
  onTimeframe: (v: Timeframe) => void;
  language: 'ru' | 'en';
  price: number;
  ticker: string;
  lowPower?: boolean;
  onEvent?: (event: MarketEvent) => void;
};
type Series = ISeriesApi<'Candlestick'> | ISeriesApi<'Line'>;
type OHLC = {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};
const up = '#24D69A',
  down = '#FF5263',
  ink = '#8798FF',
  fmt = (n: number) =>
    n.toLocaleString('en-US', {
      maximumFractionDigits: n >= 10 ? 2 : n >= 1 ? 4 : 8,
    });
const period: Record<Timeframe, number> = {
  '1S': 1,
  '5S': 5,
  '15S': 15,
  '1M': 60,
  '5M': 300,
  '15M': 900,
  '1H': 3600,
  '4H': 14400,
  '1D': 86400,
};
const epoch = (n: number) => n as UTCTimestamp;
export default function MarketChart({
  candles,
  events,
  timeframe,
  onTimeframe,
  language,
  price,
  ticker,
  lowPower = false,
  onEvent,
}: Props) {
  const ru = language === 'ru',
    outer = useRef<HTMLElement>(null),
    mount = useRef<HTMLDivElement>(null);
  const api = useRef<IChartApi | null>(null),
    series = useRef<Series | null>(null),
    vol = useRef<ISeriesApi<'Histogram'> | null>(null),
    markers = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const data = useRef<Candle[]>([]),
    listener = useRef<Props['onEvent']>(onEvent),
    markerMap = useRef(new Map<number, MarketEvent>());
  const [mode, setMode] = useState<'candles' | 'line'>('candles'),
    [volume, setVolume] = useState(true),
    [showEvents, setShowEvents] = useState(true),
    [full, setFull] = useState(false),
    [hover, setHover] = useState<OHLC | null>(null);
  const prev = useRef<{
    key: string;
    first: number;
    last: number;
    length: number;
  } | null>(null);
  const key = ticker + '/' + timeframe + '/' + mode,
    scale = Math.max(
      2,
      Math.min(
        8,
        Number.isFinite(price) && price > 0
          ? Math.ceil(-Math.log10(price)) + 4
          : 4,
      ),
    );
  const recent = candles[candles.length - 1],
    stats = hover ?? recent;
  const labels = useMemo(
    () => ({
      candle: ru ? 'Свечи' : 'Candles',
      line: ru ? 'Линия' : 'Line',
      volume: ru ? 'Объём' : 'Volume',
      events: ru ? 'События' : 'Events',
      chart: ru ? 'Интерактивный график' : 'Interactive chart',
    }),
    [ru],
  );
  useEffect(() => {
    listener.current = onEvent;
  }, [onEvent]);
  useEffect(() => {
    const host = mount.current;
    if (!host) return;
    const c = createChart(host, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: '#101216' },
        textColor: '#9298a7',
        fontFamily: '"JetBrains Mono Variable",ui-monospace,monospace',
        fontSize: 10,
        attributionLogo: false,
        panes: {
          separatorColor: '#2b2e38',
          separatorHoverColor: '#45495c',
          enableResize: true,
        },
      },
      grid: {
        vertLines: { color: '#1a1d24' },
        horzLines: { color: '#1d2027' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: '#8798ff80',
          labelBackgroundColor: '#343952',
          style: LineStyle.Dashed,
        },
        horzLine: {
          color: '#8798ff80',
          labelBackgroundColor: '#343952',
          style: LineStyle.Dashed,
        },
      },
      rightPriceScale: {
        borderColor: '#272a33',
        mode: PriceScaleMode.Logarithmic,
        scaleMargins: { top: 0.12, bottom: 0.09 },
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: true,
        borderColor: '#272a33',
        rightOffset: 3,
        fixRightEdge: false,
      },
      localization: { locale: ru ? 'ru-RU' : 'en-US' },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
      handleScale: {
        pinch: true,
        mouseWheel: true,
        axisPressedMouseMove: true,
      },
    });
    api.current = c;
    const s: Series =
      mode === 'candles'
        ? c.addSeries(CandlestickSeries, {
            upColor: up,
            downColor: down,
            borderVisible: false,
            wickUpColor: up,
            wickDownColor: down,
            priceFormat: {
              type: 'price',
              precision: scale,
              minMove: 10 ** -scale,
            },
          })
        : c.addSeries(LineSeries, {
            color: ink,
            lineWidth: 2,
            crosshairMarkerRadius: 3,
            priceFormat: {
              type: 'price',
              precision: scale,
              minMove: 10 ** -scale,
            },
          });
    series.current = s;
    const v = c.addSeries(
      HistogramSeries,
      {
        priceScaleId: 'right',
        priceFormat: { type: 'volume' },
        priceLineVisible: false,
        lastValueVisible: false,
        base: 0,
      },
      1,
    );
    vol.current = v;
    c.panes()[0].setStretchFactor(4);
    c.panes()[1].setStretchFactor(1);
    c.priceScale('right', 1).applyOptions({
      mode: PriceScaleMode.Normal,
      borderColor: '#272a33',
      scaleMargins: { top: 0.12, bottom: 0 },
      visible: true,
    });
    markers.current = createSeriesMarkers(s, []);
    const move = (t?: Time) => {
      if (typeof t !== 'number') {
        setHover(null);
        return;
      }
      const a = data.current;
      let l = 0,
        h = a.length - 1;
      while (l <= h) {
        const m = (l + h) >>> 1;
        if (a[m].time === t) {
          setHover(a[m]);
          return;
        }
        if (a[m].time < t) l = m + 1;
        else h = m - 1;
      }
      setHover(null);
    };
    c.subscribeCrosshairMove((p) => move(p.time));
    c.subscribeClick((p) => {
      if (typeof p.time === 'number') {
        const e = markerMap.current.get(p.time);
        if (e && listener.current) listener.current(e);
      }
    });
    prev.current = null;
    return () => {
      markers.current = null;
      series.current = null;
      vol.current = null;
      api.current = null;
      c.remove();
    };
  }, [mode, ticker, timeframe, language, ru, scale]);
  useEffect(() => {
    data.current = candles;
    const s = series.current,
      v = vol.current,
      c = api.current;
    if (!s || !v || !c) return;
    const p = prev.current,
      first = candles[0]?.time ?? 0,
      last = candles.at(-1)?.time ?? 0;
    const candle = (x: Candle) => ({
      time: epoch(x.time),
      open: x.open,
      high: x.high,
      low: x.low,
      close: x.close,
    });
    const line = (x: Candle) => ({ time: epoch(x.time), value: x.close });
    const bar = (x: Candle) => ({
      time: epoch(x.time),
      value: x.volume,
      color: x.close >= x.open ? '#1a6956' : '#733b48',
    });
    // First load, rewinds and gaps replace the whole series; normal live updates touch just the last bar.
    const append = !!(
      p &&
      p.key === key &&
      p.first === first &&
      p.length > 0 &&
      candles.length >= p.length &&
      candles.length - p.length <= 1 &&
      last >= p.last &&
      (last === p.last || candles[candles.length - 2]?.time === p.last)
    );
    if (append && candles.length) {
      const tail = candles[candles.length - 1];
      if (mode === 'candles')
        (s as ISeriesApi<'Candlestick'>).update(candle(tail));
      else (s as ISeriesApi<'Line'>).update(line(tail));
      v.update(bar(tail));
    } else {
      if (mode === 'candles')
        (s as ISeriesApi<'Candlestick'>).setData(candles.map(candle));
      else (s as ISeriesApi<'Line'>).setData(candles.map(line));
      v.setData(candles.map(bar));
    }
    if (!p || p.key !== key) {
      if (candles.length)
        c.timeScale().setVisibleLogicalRange({
          from: Math.max(-2, candles.length - (lowPower ? 48 : 78)),
          to: candles.length + 2,
        });
      setHover(null);
    }
    c.timeScale().applyOptions({
      secondsVisible: period[timeframe] < 60,
      timeVisible: period[timeframe] < 86400,
    });
    c.panes()[1]?.setVisible(volume);
    prev.current = { key, first, last, length: candles.length };
    const map = new Map<number, MarketEvent>();
    if (showEvents && candles.length) {
      const stamps = new Set(candles.map((k) => k.time));
      for (const e of [...events].sort((a, b) => a.time - b.time)) {
        const t = Math.floor(e.time / period[timeframe]) * period[timeframe];
        if (stamps.has(t)) map.set(t, e);
      }
    }
    markerMap.current = map;
    const symbols: SeriesMarker<Time>[] = [...map.entries()].map(([t, e]) => ({
      time: epoch(t),
      position: e.kind === 'signal' ? 'aboveBar' : 'belowBar',
      color:
        e.kind === 'signal' || e.kind === 'resolution' ? '#ff8b79' : '#8798ff',
      shape: e.kind === 'signal' ? 'arrowDown' : 'circle',
      size: 0.7,
      text: '',
    }));
    markers.current?.setMarkers(symbols);
  }, [
    candles,
    events,
    timeframe,
    key,
    mode,
    volume,
    showEvents,
    lowPower,
    language,
    scale,
  ]);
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
      await document.exitFullscreen().catch(() => {});
      setFull(false);
    } else if (full) setFull(false);
    else {
      setFull(true);
      try {
        await outer.current?.requestFullscreen?.();
      } catch {
        /* CSS fallback remains active on unsupported mobile browsers. */
      }
    }
  };
  return (
    <section
      className={'px-chart' + (full ? ' px-chart--full' : '')}
      ref={outer}
      aria-label={labels.chart}
    >
      <div className="px-chart-tools">
        <div
          className="px-chart-periods"
          aria-label={ru ? 'Интервал' : 'Timeframe'}
        >
          {TIMEFRAMES.map((t) => (
            <button
              type="button"
              key={t}
              aria-pressed={t === timeframe}
              onClick={() => onTimeframe(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="px-chart-switches">
          <button
            type="button"
            title={labels.candle}
            aria-label={labels.candle}
            aria-pressed={mode === 'candles'}
            onClick={() => setMode('candles')}
          >
            <CandlestickChart />
          </button>
          <button
            type="button"
            title={labels.line}
            aria-label={labels.line}
            aria-pressed={mode === 'line'}
            onClick={() => setMode('line')}
          >
            <ChartNoAxesCombined />
          </button>
          <button
            type="button"
            title={labels.volume}
            aria-label={labels.volume}
            aria-pressed={volume}
            onClick={() => setVolume(!volume)}
          >
            <BarChart3 />
          </button>
          <button
            type="button"
            title={labels.events}
            aria-label={labels.events}
            aria-pressed={showEvents}
            onClick={() => setShowEvents(!showEvents)}
          >
            <Flag />
          </button>
          <button
            type="button"
            title={ru ? 'Вписать график' : 'Fit chart'}
            aria-label={ru ? 'Вписать график' : 'Fit chart'}
            onClick={() => api.current?.timeScale().fitContent()}
          >
            <ScanLine />
          </button>
          <button
            type="button"
            title={ru ? 'Полный экран' : 'Fullscreen'}
            aria-label={ru ? 'Полный экран' : 'Fullscreen'}
            onClick={() => void toggleFull()}
          >
            {full ? <Minimize2 /> : <Expand />}
          </button>
        </div>
      </div>
      <div className="px-chart-quote">
        <Activity size={13} />
        <strong>{ticker}</strong>
        <span> / SIM</span>
        <span className="px-chart-interval">{timeframe} · LOG</span>
        {stats && (
          <div className="px-ohlc">
            {(['open', 'high', 'low', 'close'] as const).map((f) => (
              <span key={f}>
                {f[0].toUpperCase()} <b>{fmt(stats[f])}</b>
              </span>
            ))}
          </div>
        )}
      </div>
      <div
        className="px-chart-canvas"
        ref={mount}
        role="img"
        aria-label={
          labels.chart + ' ' + ticker + (recent ? ' ' + fmt(recent.close) : '')
        }
      />
      {!candles.length && (
        <div className="px-chart-empty">
          {ru
            ? 'Для этого момента пока нет свечей.'
            : 'No candles at this point in the simulation.'}
        </div>
      )}
      <footer className="px-chart-credit">
        <span>{ru ? 'Вымышленные данные' : 'Fictional data'} · UTC</span>
        <a
          href="https://www.tradingview.com/"
          target="_blank"
          rel="noopener noreferrer"
        >
          TradingView Lightweight Charts™ · © 2025 TradingView, Inc. ↗
        </a>
      </footer>
    </section>
  );
}
