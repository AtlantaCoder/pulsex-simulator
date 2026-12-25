/** All numbers and identities are fictional simulation data. Time is Unix seconds. */
export const TIMEFRAMES = ['1S','5S','15S','1M','5M','15M','1H','4H','1D'] as const;
export type Timeframe = typeof TIMEFRAMES[number];
export type Stage = 'new'|'final'|'migrated';
export const SCENARIOS = ['growth','viral','fade','panic','recovery','sideways','abandoned','fraud','comeback'] as const;
export type Scenario = typeof SCENARIOS[number];
export type Candle = {time:number;open:number;high:number;low:number;close:number;volume:number};
export interface Coin {
 id:string; name:string; ticker:string; avatarSeed:number; color:string; stage:Stage; listedAt:number;
 price:number; marketCap:number; liquidity:number; volume:number; holders:number; changePct:number;
 devPct:number; topPct:number; botPct:number; risk:number; signals:string[]; sparkline:number[]; newsIds:string[];
}
export interface News {
 id:string; time:number; title:string; body:string; author:string; avatarSeed:number; views:number; comments:number; reposts:number;
 credibility:'unverified'|'corroborated'|'corrected'; coinIds:string[]; trail:{time:number;label:string}[]; replies:{author:string;text:string}[]; fictional:true;
}
export interface NPC {id:string;name:string;role:string;avatarSeed:number;sharePct:number}
export interface Activity {id:string;time:number;npcId:string;action:string;volume:number}
export interface MarketEvent {id:string;time:number;kind:'news'|'signal'|'stage'|'resolution';label:string;newsId?:string}
export interface Investigation {id:string;coinId:string;title:string;time:number;options:string[]; explanation:string; signals:string[]; timeline:MarketEvent[]; kind:string}
export interface MarketSnapshot {seed:string;tick:number;time:number;sentiment:number;coins:Coin[];news:News[];cases:Investigation[]}
export interface CoinDetail {coin:Coin;events:MarketEvent[];participants:NPC[];activity:Activity[];news:News[];cases:Investigation[];developer:NPC}
export interface MarketOptions {count?:number;scenario?:Scenario}
