/** All numbers and identities are fictional simulation data. Time is Unix seconds. */
export const TIMEFRAMES = ['1S','5S','15S','30S','1M','5M','15M','1H','4H','1D'] as const;
export type Timeframe = typeof TIMEFRAMES[number];
export type Stage = 'new'|'final'|'migrated';
export const SCENARIOS = ['growth','viral','fade','panic','recovery','sideways','abandoned','fraud','comeback'] as const;
export type Scenario = typeof SCENARIOS[number];
export type Candle = {time:number;open:number;high:number;low:number;close:number;volume:number};
import type {StudioKind,StudioTheme,StudioContext,StudioStrength,StudioWaveDuration} from './studio';
export type MarketModel='crowd-2'|'crowd-3'|'crowd-4'|'crowd-5';
// The current private AMM supports deep exits; even squared marks and reciprocal
// token reserves remain representable at this lower bound. It is not a size cap.
export const MIN_PERSONAL_FACTOR=1e-100, MAX_PERSONAL_FACTOR=1e100;

export interface NPCProfile {style:string;goal:string;risk:number;expertise?:StudioTheme[]}
export interface NPCAnalysis {riskPerception:number;confidence:number;stance:'observe'|'cautious'|'curious';evidence:string[];asOf:number}
export interface NPCPsychology {experience:number;emotion:'calm'|'curious'|'fearful'|'excited'|'cautious';fomo:number;fear:number;conviction:number;decisions:number}
export interface NPCMemory {lastSide:'buy'|'sell'|null;lastMark:number|null;trades:number;realized?:number}
export interface SimFailure {kind:'liquidity-loss'|'abandoned'|'confidence-collapse';phase:'warning'|'resolved';time:number;explanation:string}
export interface PopulationMetrics {total:number;perPool:number;active10s:number;active60s:number;canonicalTotal?:number;launchTotal?:number}
export interface NpcLaunchMetadata {creatorId:string;creatorName:string;sequence:number;familyId:string;familyName:string;familyNameRu:string;relatedCoinIds:string[];previousLaunches:number;rosterSize:number;descriptionRu:string}
export interface NpcLaunchMetrics {total:number;active:number;retired:number;last60s:number}
export interface Coin {
 context?:StudioContext;npcCount?:number;npcActive10s?:number;npcActive60s?:number;failure?:SimFailure;
 creator?:'player'|'npc';launch?:NpcLaunchMetadata;lifecycle?:'active'|'retired';description?:string;studioTheme?:StudioTheme;featuredLaunch?:true;topic?:StudioTheme;interestWave?:{id:string;startsAt:number;endsAt:number;kind?:'dump';strength?:StudioStrength;duration?:StudioWaveDuration};
 id:string; name:string; ticker:string; avatarSeed:number; color:string; stage:Stage; listedAt:number;listedUntil:number;
 price:number; marketCap:number; liquidity:number; volume:number; holders:number; changePct:number;theme?:'cn';themeName?:string;waveActive?:boolean;
 supply:number;baseReserve:number;quoteReserve:number;buys5m:number;sells5m:number;volume5m:number;buys10s:number;sells10s:number;volume10s:number;marketTime:number;lastTradeTime:number;
 devPct:number; topPct:number; botPct:number; risk:number; signals:string[]; sparkline:number[]; newsIds:string[];
}
export type NewsDelivery={scope:'sandbox';at:number;pools:number;recipients:number};
export interface News {
 delivery?:NewsDelivery;topic?:StudioTheme;context?:StudioContext;scenarioKind?:'interest-wave'|'risk-wave';scenarioStrength?:StudioStrength;scenarioDuration?:StudioWaveDuration;
 creator?:'player'|'npc';studioKind?:StudioKind;
 id:string; time:number; title:string; body:string; author:string; avatarSeed:number; views:number; comments:number; reposts:number;
 theme?:'cn';credibility:'unverified'|'corroborated'|'corrected'; coinIds:string[]; trail:{time:number;label:string}[]; replies:{author:string;text:string}[]; fictional:true;
}
export interface NPC {profile?:NPCProfile;analysis?:NPCAnalysis;psychology?:NPCPsychology;memory?:NPCMemory;interests?:StudioTheme[];awareNews?:{id:string;time:number}[];id:string;name:string;role:string;theme?:'cn';avatarSeed:number;sharePct:number;cash:number;tokens:number;costBasis:number;buys:number;sells:number;lastTradeTime:number|null;state:'watching'|'holding'|'cooldown';initialCash:number;initialTokens:number}
/** Actual simulated AMM execution; markPrice is the post-swap marginal spot. */
export interface MarketPrint {id:string;time:number;seq:number;side:'buy'|'sell';quantity:number;notional:number;price:number;markPrice:number;npcId:string;role:string;source:'npc'|'player';orderId?:string;studioNewsId?:string;theme?:'cn';wave?:boolean}
/** Personal flow affects only that player's deterministic market branch. Ancient compacted flows use anchors, not fabricated prints. */
export interface PlayerMarketFlow {id:string;coinId:string;time:number;side:'buy'|'sell';factor:number;quantity:number;notional:number;price:number;anchor?:true;model?:'crowd-1'|MarketModel}
export interface Activity {id:string;time:number;npcId:string;action:string;volume:number;side?:'buy'|'sell';quantity?:number;price?:number;markPrice?:number;source?:'npc'|'player'}
export interface MarketEvent {id:string;time:number;kind:'news'|'signal'|'stage'|'resolution';label:string;newsId?:string}
export interface Investigation {id:string;coinId:string;title:string;time:number;options:string[]; explanation:string; signals:string[]; timeline:MarketEvent[]; kind:string}
export interface MarketSnapshot {npcLaunches?:NpcLaunchMetrics;npcPopulation?:PopulationMetrics;seed:string;tick:number;time:number;sentiment:number;coins:Coin[];news:News[];cases:Investigation[]}
export interface CoinDetail {coin:Coin;events:MarketEvent[];participants:NPC[];activity:Activity[];fills:MarketPrint[];news:News[];cases:Investigation[];developer:NPC}
export interface MarketOptions {count?:number;scenario?:Scenario;model?:MarketModel;npcLaunches?:boolean}
