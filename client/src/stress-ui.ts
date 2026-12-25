import {STUDIO_NEWS_DURATION,STUDIO_STRESS_TARGETS,type MarketPrint,type StudioAttention} from '@engine';
import type {Lang} from './shared';
import {number,tr} from './shared';
export type StressLevel='normal'|'strong'|'extreme';
export type StressDuration=30|60|90|180|300;
export const stressLabel=(level:StressLevel,lang:Lang)=>({normal:['Обычный','Normal'],strong:['Сильный','Strong'],extreme:['Экстремальный','Extreme']} as const)[level][lang==='ru'?0:1];
export function stressRange(kind:'pump'|'dump',level:StressLevel,lang:Lang):string{
 const [low,high]=STUDIO_STRESS_TARGETS[kind][level],n=(v:number)=>(v>0?'+':v<0?'−':'')+number(Math.abs(v),lang,1)+'%';
 return kind==='pump'?n(low)+' … '+n(high):n(high)+' … '+n(low);
}
export const waveDuration=(a:StudioAttention)=>a.duration??STUDIO_NEWS_DURATION;
export function scenarioStats(engine:{fills(id:string,from:number,to:number,limit?:number):MarketPrint[]},coinId:string,eventId:string,from:number,to:number){
 let buys=0,sells=0,first:number|undefined,last:number|undefined,total=0;
 for(let start=from;start<to;start+=30){
  const actual=engine.fills(coinId,start,Math.min(start+30,to),50_000);
  for(const f of actual){
   if(Number.isFinite(f.markPrice)&&f.markPrice>0){first??=f.markPrice;last=f.markPrice;total++;}
   if(f.source==='npc'&&f.studioNewsId===eventId){if(f.side==='buy')buys++;else sells++;}
  }
 }
 const change=total>=2&&first!==undefined&&last!==undefined?(last/first-1)*100:undefined;
 return {buys,sells,change:change!==undefined&&Number.isFinite(change)?change:undefined};
}
export function observedLabel(change:number|undefined,lang:Lang){
 return change===undefined?tr(lang,'Недостаточно сделок','Not enough swaps'):(change>0?'+':'')+number(change,lang,2)+'%';
}
