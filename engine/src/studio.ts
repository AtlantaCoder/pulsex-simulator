/** Private, bounded game authoring data. No external publication, URLs or money. */
import {canPublishAt} from './world-identity';
export const STUDIO_LIFETIME_TICKS=7*86400;
export const STUDIO_MAX_COINS=12, STUDIO_MAX_POSTS=40, STUDIO_NEWS_DURATION=90;
export const STUDIO_THEMES=['classic','cn','space','nature'] as const;
export const STUDIO_KINDS=['report','rumor','fake','debunk'] as const;
export type StudioTheme=typeof STUDIO_THEMES[number];
export type StudioKind=typeof STUDIO_KINDS[number];
export interface StudioCoinDraft {name:string;ticker:string;description:string;theme:StudioTheme}
export interface StudioPostDraft {coinId:string;title:string;body:string;kind:StudioKind}
export interface StudioMeta {id:string;seed:string;createdTick:number;requestId:string}
export type StudioCoin=StudioCoinDraft&StudioMeta&{broadcastLaunch?:true};
export type StudioPost=StudioPostDraft&StudioMeta&{broadcast?:true};
export interface StudioState {version:1;coins:StudioCoin[];posts:StudioPost[]}
export class StudioError extends Error {constructor(readonly code:'INVALID'|'LIMIT'|'CONFLICT'|'NOT_FOUND'){super(code);this.name='StudioError'}}
function fail(code:StudioError['code']):never{throw new StudioError(code)}
export function initialStudioState():StudioState{return {version:1,coins:[],posts:[]}}
const rec=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v);
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const idOK=(id:unknown,prefix:string):id is string=>typeof id==='string'&&id.startsWith(prefix)&&uuid.test(id.slice(prefix.length));
function plain(x:unknown,min:number,max:number){if(typeof x!=='string'||x.length>max*3)fail('INVALID');const v=x.normalize('NFKC').trim().replace(/ +/g,' ');if(v.length<min||v.length>max||/[\p{Cc}\p{Cf}<>@]|(?:https?:|www\.|(?:^|\s)[\w-]+\.(?:com|org|io|ru|me)\b)/iu.test(v))fail('INVALID');return v}
function meta(v:StudioMeta,prefix:string):StudioMeta{if(!rec(v)||!idOK(v.id,prefix)||typeof v.seed!=='string'||!v.seed.length||v.seed.length>128||!Number.isSafeInteger(v.createdTick)||v.createdTick<0||v.createdTick>2147483647||typeof v.requestId!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/.test(v.requestId))fail('INVALID');return {id:v.id,seed:v.seed,createdTick:v.createdTick,requestId:v.requestId}}
export function validateCoinDraft(x:unknown):StudioCoinDraft{if(!rec(x)||!STUDIO_THEMES.includes(x.theme as StudioTheme))fail('INVALID');const ticker=plain(x.ticker,2,8).toUpperCase();if(!/^[A-Z][A-Z0-9]{1,7}$/.test(ticker))fail('INVALID');return {name:plain(x.name,2,40),ticker,description:plain(x.description,3,180),theme:x.theme as StudioTheme}}
export function validatePostDraft(x:unknown):StudioPostDraft{if(!rec(x)||!STUDIO_KINDS.includes(x.kind as StudioKind)||typeof x.coinId!=='string'||!(idOK(x.coinId,'sc-')||/^px-[0-9a-z]+-[0-9a-z]{1,3}-[0-9a-z]{1,8}$/.test(x.coinId)))fail('INVALID');return {coinId:x.coinId,title:plain(x.title,3,80),body:plain(x.body,3,420),kind:x.kind as StudioKind}}
const exact=(x:object,keys:string[])=>Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const sameDraft=(a:object,b:object)=>Object.entries(b).every(([k,v])=>Reflect.get(a,k)===v);
function duplicate(state:StudioState,draft:object,m:StudioMeta,prefix:string){const all=[...state.coins,...state.posts],prior=all.find(p=>p.requestId===m.requestId);if(prior){if(prior.id.startsWith(prefix)&&prior.seed===m.seed&&sameDraft(prior,draft))return true;fail('CONFLICT')}if(all.some(p=>p.id===m.id))fail('CONFLICT');return false}
function insertStudioCoin(s:StudioState,d:StudioCoinDraft,m:StudioMeta,broadcastLaunch:boolean):StudioState{const draft=validateCoinDraft(d),metadata=meta(m,'sc-');if(duplicate(s,draft,metadata,'sc-'))return s;if(s.coins.some(c=>c.seed===m.seed&&c.ticker===draft.ticker))fail('CONFLICT');if(s.coins.length>=STUDIO_MAX_COINS)fail('LIMIT');return {...s,coins:[...s.coins,{...draft,...metadata,...(broadcastLaunch?{broadcastLaunch:true as const}:{})}]}}
export function appendStudioCoin(s:StudioState,d:StudioCoinDraft,m:StudioMeta):StudioState{return insertStudioCoin(s,d,m,true)}
function insertStudioPost(s:StudioState,d:StudioPostDraft,m:StudioMeta,broadcast:boolean):StudioState{const draft=validatePostDraft(d),metadata=meta(m,'sn-');if(duplicate(s,draft,metadata,'sn-'))return s;const active=draft.coinId.startsWith('sc-')?s.coins.some(c=>c.id===draft.coinId&&c.seed===metadata.seed&&c.createdTick<=metadata.createdTick&&metadata.createdTick<c.createdTick+STUDIO_LIFETIME_TICKS):canPublishAt(metadata.seed,draft.coinId,metadata.createdTick);if(!active)fail('NOT_FOUND');if(s.posts.length>=STUDIO_MAX_POSTS)fail('LIMIT');return {...s,posts:[...s.posts,{...draft,...metadata,...(broadcast?{broadcast:true as const}:{})}]}}
export function appendStudioPost(s:StudioState,d:StudioPostDraft,m:StudioMeta):StudioState{return insertStudioPost(s,d,m,true)}
export function isStudioState(x:unknown):x is StudioState{if(!rec(x)||!exact(x,['version','coins','posts'])||x.version!==1||!Array.isArray(x.coins)||!Array.isArray(x.posts)||x.coins.length>STUDIO_MAX_COINS||x.posts.length>STUDIO_MAX_POSTS)return false;try{let s=initialStudioState();for(const c of x.coins){if(c?.broadcastLaunch!==undefined&&c.broadcastLaunch!==true)return false;const n=insertStudioCoin(s,c,c,c?.broadcastLaunch===true);if(s===n||!exact(c,Object.keys(n.coins.at(-1)!))||!sameDraft(c,n.coins.at(-1)!))return false;s=n}for(const p of x.posts){if(p?.broadcast!==undefined&&p.broadcast!==true)return false;const n=insertStudioPost(s,p,p,p?.broadcast===true);if(s===n||!exact(p,Object.keys(n.posts.at(-1)!))||!sameDraft(p,n.posts.at(-1)!))return false;s=n}return true}catch{return false}}
