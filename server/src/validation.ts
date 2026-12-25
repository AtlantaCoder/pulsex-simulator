import { validateCoinDraft, validatePostDraft, validateAttentionDraft, StudioError } from "../../engine/src/studio.js";
import type { Mutation } from "./contract.js";
export class Problem extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
  }
}
export const reject = (message: string): never => {
  throw new Problem(400, message);
};
const id = /^[a-zA-Z0-9_.:-]{1,160}$/;
export function isId(v: unknown): v is string {
  return (
    typeof v === "string" &&
    id.test(v) &&
    !["__proto__", "constructor", "prototype"].includes(v)
  );
}
function studioRequestId(v: unknown): v is string {
  return typeof v === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,95}$/.test(v);
}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return reject("Expected a JSON object");
  return value as Record<string, unknown>;
}
function keys(o: Record<string, unknown>, names: string[]) {
  if (
    Object.keys(o).some((k) => !names.includes(k)) ||
    names.some((k) => !Object.hasOwn(o, k))
  )
    reject("Invalid fields");
}
function safeText(value: unknown, max: number): value is string {
  return (
    typeof value === "string" &&
    value.length <= max &&
    ![...value].some((ch) => {
      const code = ch.charCodeAt(0);
      return (code < 32 && ![9, 10, 13].includes(code)) || code === 127;
    })
  );
}
export function readCredentials(v: unknown) {
  const o = record(v);
  keys(o, ["username", "password"]);
  if (
    typeof o.username !== "string" ||
    !/^[a-zA-Z0-9_-]{3,32}$/.test(o.username) ||
    typeof o.password !== "string" ||
    o.password.length < 10 ||
    o.password.length > 128
  )
    return reject(
      "Username: 3–32 letters, digits, _ or -. Password: 10–128 characters.",
    );
  return { username: o.username.toLowerCase(), password: o.password };
}
export function readMutation(v: unknown): Mutation {
  const o = record(v);
  switch (o.action) {
    case "createToken": {
      keys(o, ["action","requestId","name","ticker","description","theme"]);
      if (!studioRequestId(o.requestId)) return reject("INVALID_STUDIO_DRAFT");
      try { return {action:o.action,requestId:o.requestId,...validateCoinDraft(o)}; }
      catch (e) { if (e instanceof StudioError) return reject("INVALID_STUDIO_DRAFT"); throw e; }
    }
    case "publishNews": {
      keys(o, ["action","requestId","coinId","title","body","kind"]);
      if (!studioRequestId(o.requestId)) return reject("INVALID_STUDIO_DRAFT");
      try { return {action:o.action,requestId:o.requestId,...validatePostDraft(o)}; }
      catch (e) { if (e instanceof StudioError) return reject("INVALID_STUDIO_DRAFT"); throw e; }
    }
    case "pump":
    case "dump": {
      const configured=["strength","duration"].filter(k=>Object.hasOwn(o,k));
      keys(o, ["action","requestId","coinId",...configured]);
      if (!studioRequestId(o.requestId)) return reject("INVALID_STUDIO_DRAFT");
      try { const draft=validateAttentionDraft(o);
        return {action:o.action,requestId:o.requestId,coinId:draft.coinId,
          ...(draft.strength!==undefined?{strength:draft.strength}:{}),...(draft.duration!==undefined?{duration:draft.duration}:{})}; }
      catch (e) { if (e instanceof StudioError) return reject("INVALID_STUDIO_DRAFT"); throw e; }
    }
    case "trade": {
      const limited = Object.hasOwn(o, "limitPrice");
      keys(o, ["action", "id", "revision", "coinId", "side", "amount", ...(limited ? ["limitPrice"] : [])]);
      if (typeof o.id !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,95}$/.test(o.id) || !isId(o.coinId)
        || (o.side !== "buy" && o.side !== "sell") || typeof o.amount !== "number"
        || !Number.isFinite(o.amount) || o.amount <= 0 || o.amount > Number.MAX_SAFE_INTEGER
        || typeof o.revision !== "number" || !Number.isSafeInteger(o.revision) || o.revision < 0
        || (limited && (typeof o.limitPrice !== "number" || !Number.isFinite(o.limitPrice) || o.limitPrice <= 0)))
        return reject("INVALID_ORDER");
      return { action: "trade", id: o.id, revision: o.revision, coinId: o.coinId, side: o.side,
        amount: o.amount, ...(limited ? { limitPrice: o.limitPrice as number } : {}) };
    }
    case "watch":
    case "portfolio":
      keys(o, ["action", "coinId", "enabled"]);
      if (!isId(o.coinId) || typeof o.enabled !== "boolean")
        return reject("Invalid observation");
      return { action: o.action, coinId: o.coinId, enabled: o.enabled };
    case "study":
      keys(o, ["action", "coinId"]);
      if (!isId(o.coinId)) return reject("Invalid coin");
      return { action: "study", coinId: o.coinId };
    case "note":
      keys(o, ["action", "coinId", "text"]);
      if (!isId(o.coinId) || !safeText(o.text, 1000))
        return reject("Invalid note");
      return { action: "note", coinId: o.coinId, text: o.text.trim() };
    case "investigate":
      keys(o, ["action", "caseId", "optionIndex"]);
      if (
        !isId(o.caseId) ||
        typeof o.optionIndex !== "number" ||
        !Number.isInteger(o.optionIndex) ||
        o.optionIndex < 0 ||
        o.optionIndex > 15
      )
        return reject("Invalid evidence choice");
      return {
        action: "investigate",
        caseId: o.caseId,
        optionIndex: o.optionIndex,
      };
    case "saveReplay": {
      const explicitModel=Object.hasOwn(o,"model"),explicitLaunches=Object.hasOwn(o,"npcLaunches");
      keys(o, ["action", "label", "seed", "tick",...(explicitModel?["model"]:[]),...(explicitLaunches?["npcLaunches"]:[])]);
      if (
        !safeText(o.label, 72) ||
        !o.label.trim() ||
        typeof o.seed !== "string" ||
        !/^[a-zA-Z0-9_.:-]{1,64}$/.test(o.seed) ||
        typeof o.tick !== "number" ||
        !Number.isInteger(o.tick) ||
        o.tick < 0 ||
        o.tick > 0x7fffffff ||
        (explicitModel && o.model!=="crowd-2" && o.model!=="crowd-3" && o.model!=="crowd-4" && o.model!=="crowd-5") ||
        (explicitLaunches && (o.npcLaunches!==true || o.model!=="crowd-5"))
      )
        return reject("Invalid replay");
      return {
        action: "saveReplay",
        label: o.label.trim(),
        seed: o.seed,
        tick: o.tick,
        ...(o.model==="crowd-2"||o.model==="crowd-3"||o.model==="crowd-4"||o.model==="crowd-5"?{model:o.model}:{}),
        ...(o.npcLaunches===true?{npcLaunches:true as const}:{}),
      };
    }
    case "deleteReplay":
      keys(o, ["action", "id"]);
      if (!isId(o.id)) return reject("Invalid replay ID");
      return { action: "deleteReplay", id: o.id };
    case "tutorial":
      keys(o, ["action", "complete"]);
      if (o.complete !== true) return reject("Invalid tutorial state");
      return { action: "tutorial", complete: true };
    case "settings":
      keys(o, ["action", "language", "lowPower", "layout"]);
      if (
        (o.language !== "ru" && o.language !== "en") ||
        typeof o.lowPower !== "boolean" ||
        (o.layout !== "default" &&
          o.layout !== "compact" &&
          o.layout !== "wide")
      )
        return reject("Invalid settings");
      return {
        action: "settings",
        language: o.language,
        lowPower: o.lowPower,
        layout: o.layout,
      };
    default:
      return reject("Unknown action");
  }
}
