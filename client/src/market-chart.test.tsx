// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, act } from '@testing-library/react';
import type { Candle, MarketPrint } from '@engine';

const spies = vi.hoisted(() => {
  const series = () => ({ setData: vi.fn(), update: vi.fn(), applyOptions: vi.fn() });
  const candles = series(), line = series(), volume = series(), marker = { setMarkers: vi.fn() }, lineMarker = { setMarkers: vi.fn() };
  const panes = [{ setStretchFactor: vi.fn() }, { setStretchFactor: vi.fn(), setVisible: vi.fn() }];
  const scale = { applyOptions: vi.fn(), scrollPosition: vi.fn(() => 3), getVisibleLogicalRange: vi.fn(() => ({ from: -1, to: 4 })), getVisibleRange: vi.fn(() => ({ from: 1, to: 3 })), setVisibleLogicalRange: vi.fn(), setVisibleRange: vi.fn(), subscribeVisibleLogicalRangeChange: vi.fn(), fitContent: vi.fn(), scrollToRealTime: vi.fn() };
  const api = { addSeries: vi.fn((name: string) => name === 'candles' ? candles : name === 'line' ? line : volume), panes: vi.fn(() => panes), priceScale: vi.fn(() => ({ applyOptions: vi.fn() })), timeScale: vi.fn(() => scale), subscribeCrosshairMove: vi.fn(), subscribeClick: vi.fn(), applyOptions: vi.fn(), remove: vi.fn() };
  return { candles,line,volume,marker,lineMarker,api,scale,create:vi.fn(() => api),markers:vi.fn((s:unknown) => s===candles ? marker : lineMarker) };
});
vi.mock('lightweight-charts', () => ({
  CandlestickSeries: 'candles', LineSeries: 'line', HistogramSeries: 'volume', ColorType:{Solid:'solid'}, CrosshairMode:{Normal:0}, PriceScaleMode:{Normal:0,Logarithmic:1}, LineStyle:{Dashed:2}, createChart:spies.create, createSeriesMarkers:spies.markers,
}));
import MarketChart from './market-chart';
const b=(time:number,close=1,volume=1):Candle=>({time,open:1,high:Math.max(1,close),low:Math.min(1,close),close,volume});
const f=(id:string,side:'buy'|'sell',source:'npc'|'player'):MarketPrint=>({id,time:3,seq:side==='buy'?1:2,side,source,npcId:'n1',role:'Trader',quantity:2,notional:4,price:2,markPrice:3});
const base=()=>({coinId:'market-1',contextId:'guest',candles:[b(1),b(2),b(3)],fills:[],events:[],timeframe:'1S' as const,onTimeframe:vi.fn(),language:'en' as const,price:1,supply:100,ticker:'SIM0',onFill:vi.fn()});
beforeEach(()=>vi.clearAllMocks());
afterEach(()=>cleanup());
describe('live chart bridge with actual engine payloads',()=>{
  it('updates current bar then appends without reinitializing chart or replacing full data',()=>{
    const p=base(); const ui=render(<MarketChart {...p}/>);
    expect(spies.create).toHaveBeenCalledTimes(1);
    expect(spies.candles.setData).toHaveBeenCalledTimes(1);
    ui.rerender(<MarketChart {...p} price={4} candles={[b(2),b(3,3,7),b(4,4,10)]}/>);
    expect(spies.create).toHaveBeenCalledTimes(1);
    expect(spies.candles.setData).toHaveBeenCalledTimes(1);
    expect(spies.candles.update.mock.calls.map(x=>x[0].time)).toEqual([3,4]);
    expect(spies.volume.update.mock.calls.map(x=>x[0].value)).toEqual([7,10]);
    expect(screen.getByTestId('chart-mark').getAttribute('data-mark')).toBe('4');
  });
  it('market capitalization uses fixed supply, retains volume and no-trade markers',()=>{
    render(<MarketChart {...base()} candles={[b(3,1,0)]}/>);
    fireEvent.click(screen.getByRole('button',{name:'Market cap'}));
    expect(screen.getByTestId('chart-mark').getAttribute('data-mark')).toBe('100');
    expect(screen.getByTestId('chart-ohlcv').getAttribute('data-close')).toBe('100');
    expect(screen.getByTestId('chart-ohlcv').getAttribute('data-volume')).toBe('0');
    expect(screen.getByText('No swaps')).toBeTruthy();
    expect(spies.create).toHaveBeenCalledTimes(1);
  });
  it('groups actual player and NPC buy/sell markers and exposes selected matching fill',()=>{
    const p=base(), own=f('player-1','buy','player'), sell=f('npc-1','sell','npc');
    const view=render(<MarketChart {...p} fills={[own,sell]}/>);
    const canvas=view.container.querySelector('.px-chart');
    expect(canvas?.getAttribute('data-player-markers')).toBe('1');
    const rendered=spies.marker.setMarkers.mock.calls.at(-1)?.[0];
    expect(rendered.map((s:{shape:string})=>s.shape)).toContain('arrowUp');
    expect(rendered.map((s:{shape:string})=>s.shape)).toContain('arrowDown');
    const click=spies.api.subscribeClick.mock.calls[0][0];
    act(()=>click({hoveredObjectId:rendered.find((s:{shape:string})=>s.shape==='arrowUp').id}));
    expect(p.onFill).toHaveBeenCalledWith(own);
    fireEvent.click(screen.getByRole('button',{name:'Trade markers'}));
    expect(canvas?.getAttribute('data-trade-markers')).toBe('0');
  });
  it('marks an actual model wave fill and never shows a live demand wave when not active',()=>{
    const p=base(),wave:MarketPrint={...f('npc-wave','buy','npc'),wave:true,theme:'cn'};
    const view=render(<MarketChart {...p} fills={[wave]} waveActive/>);
    expect(screen.getByTestId('wave-active').textContent).toContain('DEMAND WAVE');
    const rendered=spies.marker.setMarkers.mock.calls.at(-1)?.[0];
    expect(rendered.some((m:{text?:string})=>m.text==='W')).toBe(true);
    view.rerender(<MarketChart {...p} fills={[f('regular','sell','npc')]} waveActive={false}/>);
    expect(screen.queryByTestId('wave-active')).toBeNull();
    expect(spies.marker.setMarkers.mock.calls.at(-1)?.[0].some((m:{text?:string})=>m.text==='W')).toBe(false);
  });
  it('uses 30S and resets data only for context identity change',()=>{
    const p=base(), view=render(<MarketChart {...p}/>);
    fireEvent.click(screen.getByRole('button',{name:'30S'}));
    expect(p.onTimeframe).toHaveBeenCalledWith('30S');
    view.rerender(<MarketChart {...p} contextId="different-identity"/>);
    expect(spies.candles.setData).toHaveBeenCalledTimes(2);
    expect(spies.create).toHaveBeenCalledTimes(1);
  });
});
