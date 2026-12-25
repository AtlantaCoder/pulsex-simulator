import { randomUUID } from "node:crypto";
import { appendStudioCoin, appendStudioPost, StudioError } from "../../engine/src/studio.js";
import type { Mutation, Progress } from "./contract.js";
import { Problem } from "./validation.js";
import type { World } from "./world.js";

type StudioMutation = Extract<Mutation, {action:"createToken" | "publishNews"}>;

/** Called inside the same per-account transaction as the wallet; no mint,
 * inventory allocation, cash transfer or public side effects on creation. */
export function applyStudioMutation(p: Progress, m: StudioMutation, world: World) {
  const snap=world.sample();
  const {tick,seed}=snap;
  const priorCoin=p.studio.coins.find(c=>c.requestId===m.requestId);
  const priorPost=p.studio.posts.find(c=>c.requestId===m.requestId);
  if ((m.action==="createToken" && priorPost) || (m.action==="publishNews" && priorCoin))
    throw new Problem(409,"STUDIO_REQUEST_CONFLICT");
  // For a retry, pass its original identity/clock into the pure reducer to
  // compare the normalized intent. Replaying never consumes budget or rechecks
  // an expired target; changed payloads cannot quietly mutate the prior record.
  const prior=priorCoin ?? priorPost;
  if (!prior) {
    const activity=[...p.studio.coins,...p.studio.posts];
    if (activity.filter(x=>x.seed===seed && x.createdTick>tick-60 && x.createdTick<=tick).length>=8)
      throw new Problem(429,"STUDIO_RATE_LIMIT");
    if (m.action==="createToken") {
      const ticker=m.ticker.normalize("NFKC").trim().toUpperCase();
      if (snap.coins.some(c=>c.ticker.toUpperCase()===ticker))
        throw new Problem(409,"STUDIO_TICKER_IN_USE");
    } else {
      const {active,market}=world.personalQuote(m.coinId,p.trading.marketFlow??[],p.studio,snap);
      if (!market || !active) throw new Problem(404,"STUDIO_TARGET_UNAVAILABLE");
    }
  }
  const stamp={id:prior?.id ?? ((m.action==="createToken"?"sc-":"sn-")+randomUUID()),
    seed:prior?.seed ?? seed,createdTick:prior?.createdTick ?? tick,requestId:m.requestId};
  try {
    if (m.action==="createToken")
      return appendStudioCoin(p.studio,{name:m.name,ticker:m.ticker,description:m.description,theme:m.theme},stamp);
    return appendStudioPost(p.studio,{coinId:m.coinId,title:m.title,body:m.body,kind:m.kind},stamp);
  } catch(e) {
    if (!(e instanceof StudioError)) throw e;
    throw new Problem(e.code==="INVALID"?400:e.code==="NOT_FOUND"?404:409,"STUDIO_"+e.code);
  }
}
