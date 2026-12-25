/** Private, bounded game authoring data. No external publication, URLs or money. */
import {canPublishAt,isNpcLaunchId} from './world-identity';
export const STUDIO_LIFETIME_TICKS=7*86400;
export const STUDIO_MAX_COINS=12, STUDIO_MAX_POSTS=40, STUDIO_NEWS_DURATION=90;
// A storage budget, not a game quota: retain every receipt. Existing state is never
// trimmed/reset on a rejected write. Charged in canonical UTF-8 bytes, including
// the JSON array brackets/commas; does not depend on simulated time or count.
export const STUDIO_ATTENTION_STORAGE_BYTES=1024*1024;
const encoder=new TextEncoder();
export const STUDIO_STRENGTHS=['normal','strong','extreme'] as const;
export type StudioStrength=typeof STUDIO_STRENGTHS[number];
export const STUDIO_WAVE_DURATIONS=[30,60,90,180,300] as const;
export type StudioWaveDuration=typeof STUDIO_WAVE_DURATIONS[number];
// Design targets for fictional stress exercises only. They are never used
// as price commands, guaranteed payouts, or feedback to optimize a real trade.
export const STUDIO_STRESS_TARGETS={
 pump:{normal:[100,500],strong:[500,2000],extreme:[2000,50000]},
 dump:{normal:[-60,-30],strong:[-95,-70],extreme:[-99.9,-95]},
} as const;
export function studioEventDuration(event:{duration?:StudioWaveDuration}){return event.duration??STUDIO_NEWS_DURATION}


export const STUDIO_THEMES=['classic','cn','space','nature','politics','ai','gaming','sports','tech','culture','animals','music','food','science','world'] as const;
export const STUDIO_KINDS=['report','rumor','fake','debunk'] as const;
export type StudioTheme=typeof STUDIO_THEMES[number];
export type StudioKind=typeof STUDIO_KINDS[number];
export interface StudioContext {topic:StudioTheme;labels:string[]}
export interface StudioCoinDraft {name:string;ticker:string;description:string;theme:StudioTheme}
export interface StudioPostDraft {coinId:string;title:string;body:string;kind:StudioKind}
export interface StudioMeta {id:string;seed:string;createdTick:number;requestId:string}
export type StudioCoin=StudioCoinDraft&StudioMeta&{broadcastLaunch?:true;contextual?:true};
export type StudioPost=StudioPostDraft&StudioMeta&{broadcast?:true;contextual?:true};
/** Internal derived event; topic/count/scenario labels cannot be supplied by callers. */
export type StudioEvent=StudioPost&{topic?:StudioTheme;context?:StudioContext;scenarioKind?:'interest-wave'|'risk-wave';strength?:StudioStrength;duration?:StudioWaveDuration};
export interface StudioAttentionDraft {coinId:string;kind?:'dump';strength?:StudioStrength;duration?:StudioWaveDuration}
export type StudioAttention=StudioAttentionDraft&StudioMeta;
export interface StudioState {version:1;coins:StudioCoin[];posts:StudioPost[];attention?:StudioAttention[]}
export class StudioError extends Error {constructor(readonly code:'INVALID'|'LIMIT'|'CONFLICT'|'NOT_FOUND'|'STORAGE_FULL'){super(code);this.name='StudioError'}}
function fail(code:StudioError['code']):never{throw new StudioError(code)}
export function initialStudioState():StudioState{return {version:1,coins:[],posts:[]}}
const rec=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v);
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const idOK=(id:unknown,prefix:string):id is string=>typeof id==='string'&&id.startsWith(prefix)&&uuid.test(id.slice(prefix.length));
function plain(x:unknown,min:number,max:number){if(typeof x!=='string'||x.length>max*3)fail('INVALID');const v=x.normalize('NFKC').trim().replace(/ +/g,' ');if(v.length<min||v.length>max||/[\p{Cc}\p{Cf}<>@]|(?:https?:|www\.|(?:^|\s)[\w-]+\.(?:com|org|io|ru|me)\b)/iu.test(v))fail('INVALID');return v}
function meta(v:StudioMeta,prefix:string):StudioMeta{if(!rec(v)||!idOK(v.id,prefix)||typeof v.seed!=='string'||!v.seed.length||v.seed.length>128||!Number.isSafeInteger(v.createdTick)||v.createdTick<0||v.createdTick>2147483647||typeof v.requestId!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/.test(v.requestId))fail('INVALID');return {id:v.id,seed:v.seed,createdTick:v.createdTick,requestId:v.requestId}}
export function validateCoinDraft(x:unknown):StudioCoinDraft{if(!rec(x)||!STUDIO_THEMES.includes(x.theme as StudioTheme))fail('INVALID');const ticker=plain(x.ticker,2,8).toUpperCase();if(!/^[A-Z][A-Z0-9]{1,7}$/.test(ticker))fail('INVALID');return {name:plain(x.name,2,40),ticker,description:plain(x.description,3,180),theme:x.theme as StudioTheme}}
export function validatePostDraft(x:unknown):StudioPostDraft{if(!rec(x)||!STUDIO_KINDS.includes(x.kind as StudioKind)||typeof x.coinId!=='string'||!(idOK(x.coinId,'sc-')||isNpcLaunchId(x.coinId)||/^px-[0-9a-z]+-[0-9a-z]{1,3}-[0-9a-z]{1,8}$/.test(x.coinId)))fail('INVALID');return {coinId:x.coinId,title:plain(x.title,3,80),body:plain(x.body,3,420),kind:x.kind as StudioKind}}
const exact=(x:object,keys:string[])=>Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const sameDraft=(a:object,b:object)=>Object.entries(b).every(([k,v])=>Reflect.get(a,k)===v);
function duplicate(state:StudioState,draft:object,m:StudioMeta,prefix:string){const all=[...state.coins,...state.posts,...(state.attention??[])],prior=all.find(p=>p.requestId===m.requestId);if(prior){if(prior.id.startsWith(prefix)&&prior.seed===m.seed){
 const d=draft as StudioAttentionDraft,a=prior as StudioAttention;
 if(prefix==='sw-'?a.coinId===d.coinId&&a.kind===d.kind&&(a.strength??'normal')===(d.strength??'normal')&&(a.duration??STUDIO_NEWS_DURATION)===(d.duration??STUDIO_NEWS_DURATION):sameDraft(prior,draft))return true;
 }fail('CONFLICT')}if(all.some(p=>p.id===m.id))fail('CONFLICT');return false}
function insertStudioCoin(s:StudioState,d:StudioCoinDraft,m:StudioMeta,broadcastLaunch:boolean,contextual:boolean):StudioState{const draft=validateCoinDraft(d),metadata=meta(m,'sc-');if(duplicate(s,draft,metadata,'sc-'))return s;if(s.coins.some(c=>c.seed===m.seed&&c.ticker===draft.ticker))fail('CONFLICT');if(s.coins.length>=STUDIO_MAX_COINS)fail('LIMIT');return {...s,coins:[...s.coins,{...draft,...metadata,...(broadcastLaunch?{broadcastLaunch:true as const}:{}),...(contextual?{contextual:true as const}:{})}]}}
export function appendStudioCoin(s:StudioState,d:StudioCoinDraft,m:StudioMeta):StudioState{return insertStudioCoin(s,d,m,true,true)}
function insertStudioPost(s:StudioState,d:StudioPostDraft,m:StudioMeta,broadcast:boolean,contextual:boolean):StudioState{const draft=validatePostDraft(d),metadata=meta(m,'sn-');if(duplicate(s,draft,metadata,'sn-'))return s;const active=draft.coinId.startsWith('sc-')?s.coins.some(c=>c.id===draft.coinId&&c.seed===metadata.seed&&c.createdTick<=metadata.createdTick&&metadata.createdTick<c.createdTick+STUDIO_LIFETIME_TICKS):canPublishAt(metadata.seed,draft.coinId,metadata.createdTick);if(!active)fail('NOT_FOUND');if(s.posts.length>=STUDIO_MAX_POSTS)fail('LIMIT');return {...s,posts:[...s.posts,{...draft,...metadata,...(broadcast?{broadcast:true as const}:{}),...(contextual?{contextual:true as const}:{})}]}}
export function appendStudioPost(s:StudioState,d:StudioPostDraft,m:StudioMeta):StudioState{return insertStudioPost(s,d,m,true,true)}
export function validateAttentionDraft(d:unknown):StudioAttentionDraft{
 if(!rec(d)||typeof d.coinId!=='string'||!(idOK(d.coinId,'sc-')||isNpcLaunchId(d.coinId)||/^px-[0-9a-z]+-[0-9a-z]{1,3}-[0-9a-z]{1,8}$/.test(d.coinId)))fail('INVALID');
 if(d.kind!==undefined&&d.kind!=='dump'||d.strength!==undefined&&!STUDIO_STRENGTHS.includes(d.strength as StudioStrength)||d.duration!==undefined&&!STUDIO_WAVE_DURATIONS.includes(d.duration as StudioWaveDuration))fail('INVALID');
 return {coinId:d.coinId,...(d.kind==='dump'?{kind:'dump' as const}:{}),...(d.strength===undefined?{}:{strength:d.strength as StudioStrength}),...(d.duration===undefined?{}:{duration:d.duration as StudioWaveDuration})};
}
function makeReceipt(s:StudioState,draft:StudioAttentionDraft,m:StudioMeta):StudioAttention{
 const active=draft.coinId.startsWith('sc-')?s.coins.some(c=>c.id===draft.coinId&&c.seed===m.seed&&c.createdTick<=m.createdTick&&m.createdTick<c.createdTick+STUDIO_LIFETIME_TICKS):canPublishAt(m.seed,draft.coinId,m.createdTick);
 if(!active)fail('NOT_FOUND');return {...draft,...m};
}
function receiptBytes(a:StudioAttention){return encoder.encode(JSON.stringify(a)).byteLength}
export function appendStudioAttention(s:StudioState,d:StudioAttentionDraft,m:StudioMeta):StudioState{
 const draft=validateAttentionDraft(d),metadata=meta(m,'sw-');if(duplicate(s,draft,metadata,'sw-'))return s;
 const receipt=makeReceipt(s,draft,metadata),list=s.attention??[];
 // Only charged when actually appending; a retry of an existing intent remains
 // valid even when no more bytes fit. Check before allocating the new array.
 let bytes=2+receiptBytes(receipt);
 for(const a of list){bytes+=1+receiptBytes(a);if(bytes>STUDIO_ATTENTION_STORAGE_BYTES)fail('STORAGE_FULL')}
 return {...s,attention:[...list,receipt]};
}
export function isStudioState(x:unknown):x is StudioState{
 if(!rec(x)||!exact(x,Object.hasOwn(x,'attention')?['version','coins','posts','attention']:['version','coins','posts'])||x.version!==1||!Array.isArray(x.coins)||!Array.isArray(x.posts)||x.coins.length>STUDIO_MAX_COINS||x.posts.length>STUDIO_MAX_POSTS||
 (Object.hasOwn(x,'attention')&&!Array.isArray(x.attention)))return false;
 try{
  let s=initialStudioState();for(const c of x.coins){if(c?.broadcastLaunch!==undefined&&c.broadcastLaunch!==true||c?.contextual!==undefined&&c.contextual!==true)return false;const n=insertStudioCoin(s,c,c,c?.broadcastLaunch===true,c?.contextual===true);if(s===n||!exact(c,Object.keys(n.coins.at(-1)!))||!sameDraft(c,n.coins.at(-1)!))return false;s=n}
  for(const p of x.posts){if(p?.broadcast!==undefined&&p.broadcast!==true||p?.contextual!==undefined&&p.contextual!==true)return false;const n=insertStudioPost(s,p,p,p?.broadcast===true,p?.contextual===true);if(s===n||!exact(p,Object.keys(n.posts.at(-1)!))||!sameDraft(p,n.posts.at(-1)!))return false;s=n}
  // Linear validation: replaying every append here would copy and rescan the
  // entire growing history for each element. IDs & intents span all operations.
  if(Array.isArray(x.attention)){
   const existing=[...s.coins,...s.posts],ids=new Set(existing.map(p=>p.id)),requests=new Set(existing.map(p=>p.requestId));
   let bytes=2;
   for(let i=0;i<x.attention.length;i++){const a=x.attention[i],n=makeReceipt(s,validateAttentionDraft(a),meta(a,'sw-'));
    if(!exact(a,Object.keys(n))||!sameDraft(a,n)||ids.has(n.id)||requests.has(n.requestId))return false;
    bytes+=receiptBytes(n)+(i===0?0:1);if(bytes>STUDIO_ATTENTION_STORAGE_BYTES)return false;
    ids.add(n.id);requests.add(n.requestId);
   }
  }return true;
 }catch{return false}
}
