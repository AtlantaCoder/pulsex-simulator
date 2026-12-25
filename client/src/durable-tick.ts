import {EPOCH,MAX_TICK,type StudioState,type TradeAccount} from '@engine';
import {hash,npcLaunchIdentity} from '../../engine/src/world-identity';

/** Use durable records to recover a delayed clock without cold-projecting the
 * entire market or importing a different seed's trading history. */
export function durableTick(seed:string,current:number,account:TradeAccount,studio:StudioState):number{
  const tag='px-'+hash(seed).toString(36)+'-',own=studio.coins.filter(c=>c.seed===seed);
  const ownIds=new Set(own.map(c=>c.id));
  let tick=current;
  for(const x of [...own,...studio.posts.filter(x=>x.seed===seed),...(studio.attention??[]).filter(x=>x.seed===seed)])tick=Math.max(tick,x.createdTick);
  for(const f of account.marketFlow??[])if(f.coinId.startsWith(tag)||ownIds.has(f.coinId)||npcLaunchIdentity(seed,f.coinId)!==null){
    const at=f.time-EPOCH;
    if(Number.isSafeInteger(at)&&at>=0&&at<=MAX_TICK)tick=Math.max(tick,at);
  }
  return tick;
}
