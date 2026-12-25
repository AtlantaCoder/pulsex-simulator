/** Stable v1.x public listing identities/lifetimes; no simulated prices or account state. */
const periods=[185,340,540,750,1100,1580,2700,10800,86400,86400*70];
export function mix(n:number){n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return(n^(n>>>16))>>>0}
export function hash(s:string){let n=2166136261;for(let i=0;i<s.length;i++)n=Math.imul(n^s.charCodeAt(i),16777619);return mix(n)}
export function publicLane(key:number,lane:number){const group=Math.floor(lane/3),period=periods[group%periods.length];
 const phase=group===0?Math.floor(period*.42):group===1?Math.floor(period*.015):Math.floor(period*(.05+.9*mix(key+group*151)/4294967296));
 const delay=lane%3===0?3:lane%3===1?9:17;return {group,period,phase,delay};}
/** v1.9 registry: A launch is a reproducible birth slot, independent of fetch
 * cadence, FPS or client time. Keep no database of fabricated external assets. */
export const NPC_LAUNCH_INTERVAL=3, NPC_LAUNCH_MAX_LIFE=900, NPC_LAUNCH_CREATORS=192;
export const NPC_LAUNCH_ACTIVE_BOUND=112;
export const NPC_LAUNCH_FAMILY_SIZE=12;
export const isNpcLaunchId=(id:unknown):boolean=>typeof id==='string'&&/^nx-[0-9a-z]{1,7}-[0-9a-z]{1,6}$/.test(id);
export interface NpcLaunchIdentity {id:string;ordinal:number;born:number;period:number;creatorIndex:number;family:number;rosterSize:number}
export function launchAt(key:number,ordinal:number):NpcLaunchIdentity{
 const h=mix(key^Math.imul(ordinal+1,0x243f6a89)),born=ordinal*NPC_LAUNCH_INTERVAL+h%NPC_LAUNCH_INTERVAL;
 // A small recurring creator cohort can sustain a project for longer.
 const longLived=ordinal%30===key%30;
 const period=longLived?600+mix(h+8223)%301:96+mix(h+8223)%193;
 return {id:'nx-'+key.toString(36)+'-'+ordinal.toString(36),ordinal,born,period,creatorIndex:(ordinal+key%NPC_LAUNCH_CREATORS)%NPC_LAUNCH_CREATORS,family:Math.floor(ordinal/NPC_LAUNCH_FAMILY_SIZE),rosterSize:27+9*(mix(h+8224)%3)};
}
export function npcLaunchIdentity(seed:string,id:string):NpcLaunchIdentity|null{
 if(!isNpcLaunchId(id))return null;
 const [,token,encoded]=id.split('-'),key=hash(seed),ordinal=parseInt(encoded,36);
 if(token!==key.toString(36)||encoded!==ordinal.toString(36)||ordinal<0||ordinal>Math.floor(2147483647/NPC_LAUNCH_INTERVAL))return null;
 const spec=launchAt(key,ordinal);return spec.born<=2147483647?spec:null;
}
export function launchCount(key:number,tick:number):number{
 if(tick<0)return 0;const ordinal=Math.floor(tick/NPC_LAUNCH_INTERVAL);
 return ordinal+Number(launchAt(key,ordinal).born<=tick);
}
export function activeLaunches(key:number,tick:number):NpcLaunchIdentity[]{
 const n=launchCount(key,tick),active:NpcLaunchIdentity[]=[];
 for(let ordinal=Math.max(0,Math.floor((tick-NPC_LAUNCH_MAX_LIFE)/NPC_LAUNCH_INTERVAL));ordinal<n;ordinal++){
  const birth=launchAt(key,ordinal);if(tick<birth.born+birth.period)active.push(birth);
 }
 return active;
}
export function canPublishAt(seed:string,id:string,tick:number){if(isNpcLaunchId(id)){const spec=npcLaunchIdentity(seed,id);return !!spec&&tick>=spec.born&&tick<spec.born+spec.period}
 const parts=/^px-([0-9a-z]+)-([0-9a-z]{1,3})-([0-9a-z]{1,8})$/.exec(id);if(!parts)return false;
 const k=hash(seed),lane=parseInt(parts[2],36),gen=parseInt(parts[3],36)-1;if(parts[1]!==k.toString(36)||lane>=1000||parts[2]!==lane.toString(36)||parts[3]!==(gen+1).toString(36))return false;
 const {period,phase,delay}=publicLane(k,lane),born=gen*period-phase+delay;return tick>=born&&tick<born+period;}
