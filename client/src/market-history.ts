import type { MarketPrint, PlayerMarketFlow } from '@engine';

export const sortFills = (a: MarketPrint,b: MarketPrint) => b.time-a.time || b.seq-a.seq;
export function mergeFills(recent: readonly MarketPrint[], extra: readonly MarketPrint[]) {
  const unique = new Map(recent.map(f=>[f.id,f]));
  for(const f of extra) if(!unique.has(f.id)) unique.set(f.id,f);
  return [...unique.values()].sort(sortFills);
}

/** Resolve recent personal orders back to the real simulated engine tape. A
 * wallet receipt is never converted into a synthetic chart print. Legacy or
 * compacted anchors without real engine executions are deliberately skipped. */
export function personalPrints(
  engine: {fills(id:string,from:number,to:number,limit?:number):MarketPrint[]},
  coinId:string, flows: readonly PlayerMarketFlow[] | undefined, at:number,
) {
  const candidates = (flows??[]).filter(f=>!f.anchor&&f.coinId===coinId&&f.time<=at).sort((a,b)=>b.time-a.time).slice(0,60);
  const byTime = new Map<number,MarketPrint[]>(), own:MarketPrint[]=[];
  for(const order of candidates){
    const t=Math.floor(order.time);
    if(!byTime.has(t))byTime.set(t,engine.fills(coinId,t,t+1,50_000));
    const f=byTime.get(t)?.find(x=>x.source==='player'&&(x.orderId===order.id||x.id===`player:${order.id}`||x.id===order.id));
    if(f)own.push(f);
  }
  return mergeFills([],own);
}
