/** Stable v1.x public listing identities/lifetimes; no simulated prices or account state. */
const periods=[185,340,540,750,1100,1580,2700,10800,86400,86400*70];
export function mix(n:number){n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return(n^(n>>>16))>>>0}
export function hash(s:string){let n=2166136261;for(let i=0;i<s.length;i++)n=Math.imul(n^s.charCodeAt(i),16777619);return mix(n)}
export function publicLane(key:number,lane:number){const group=Math.floor(lane/3),period=periods[group%periods.length];
 const phase=group===0?Math.floor(period*.42):group===1?Math.floor(period*.015):Math.floor(period*(.05+.9*mix(key+group*151)/4294967296));
 const delay=lane%3===0?3:lane%3===1?9:17;return {group,period,phase,delay};}
export function canPublishAt(seed:string,id:string,tick:number){const parts=/^px-([0-9a-z]+)-([0-9a-z]{1,3})-([0-9a-z]{1,8})$/.exec(id);if(!parts)return false;
 const k=hash(seed),lane=parseInt(parts[2],36),gen=parseInt(parts[3],36)-1;if(parts[1]!==k.toString(36)||lane>=1000||parts[2]!==lane.toString(36)||parts[3]!==(gen+1).toString(36))return false;
 const {period,phase,delay}=publicLane(k,lane),born=gen*period-phase+delay;return tick>=born&&tick<born+period;}
