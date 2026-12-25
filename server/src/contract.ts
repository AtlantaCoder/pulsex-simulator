import { initialStudioState, type StudioState, type StudioCoinDraft, type StudioPostDraft, type StudioStrength, type StudioWaveDuration } from "../../engine/src/studio.js";
import { initialTradeAccount, type TradeAccount, type TradeOrder } from "../../engine/src/trading.js";
export interface User {
  id: string;
  username: string;
}
export interface Clock {
  revision: 1;
  seed: string;
  tick: number;
  count: number;
}
export type Layout = "default" | "compact" | "wide";
export interface Settings {
  language: "ru" | "en";
  lowPower: boolean;
  layout: Layout;
}
export type ReplayModel = "crowd-2" | "crowd-3" | "crowd-4" | "crowd-5";
export interface Progress {
  studio: StudioState;
  trading: TradeAccount;
  watchlist: string[];
  portfolio: { coinId: string; initialPrice: number; addedTick: number }[];
  notes: Record<string, string>;
  studied: string[];
  investigations: {
    caseId: string;
    kind?: string;
    correct: boolean;
    xp: number;
    at: string;
  }[];
  replays: { id: string; label: string; seed: string; tick: number; model?:ReplayModel; npcLaunches?:true }[];
  settings: Settings;
  xp: number;
  level: number;
  tutorial: boolean;
}
export type Mutation =
  | ({ action: "createToken"; requestId: string } & StudioCoinDraft)
  | ({ action: "publishNews"; requestId: string } & StudioPostDraft)
  | { action:"pump"; requestId:string; coinId:string; strength?:StudioStrength; duration?:StudioWaveDuration }
  | { action:"dump"; requestId:string; coinId:string; strength?:StudioStrength; duration?:StudioWaveDuration }
  | ({ action: "trade" } & TradeOrder)
  | { action: "watch" | "portfolio"; coinId: string; enabled: boolean }
  | { action: "note"; coinId: string; text: string }
  | { action: "study"; coinId: string }
  | { action: "investigate"; caseId: string; optionIndex: number }
  | { action: "saveReplay"; label: string; seed: string; tick: number; model?:ReplayModel; npcLaunches?:true }
  | { action: "deleteReplay"; id: string }
  | ({ action: "settings" } & Settings)
  | { action: "tutorial"; complete: true };
export function emptyProgress(): Progress {
  return {
    studio: initialStudioState(),
    trading: initialTradeAccount(),
    watchlist: [],
    portfolio: [],
    notes: {},
    studied: [],
    investigations: [],
    replays: [],
    settings: { language: "en", lowPower: false, layout: "default" },
    xp: 0,
    level: 1,
    tutorial: false,
  };
}
