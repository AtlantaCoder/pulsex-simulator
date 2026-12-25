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
export interface Progress {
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
  replays: { id: string; label: string; seed: string; tick: number }[];
  settings: Settings;
  xp: number;
  level: number;
  tutorial: boolean;
}
export type Mutation =
  | ({ action: "trade" } & TradeOrder)
  | { action: "watch" | "portfolio"; coinId: string; enabled: boolean }
  | { action: "note"; coinId: string; text: string }
  | { action: "study"; coinId: string }
  | { action: "investigate"; caseId: string; optionIndex: number }
  | { action: "saveReplay"; label: string; seed: string; tick: number }
  | { action: "deleteReplay"; id: string }
  | ({ action: "settings" } & Settings)
  | { action: "tutorial"; complete: true };
export function emptyProgress(): Progress {
  return {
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
