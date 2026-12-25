/** Public context only; deliberately separate from virtual market and wallet. */
export const REAL_NEWS_MAX_ITEMS=24;
export const REAL_NEWS_MAX_TITLE=180;
export const REAL_NEWS_RAW_URL="https://raw.githubusercontent.com/AtlantaCoder/pulsex-simulator/news-feed/news-feed.json";
export const REAL_SOURCE_HOSTS={
 "Indian Express":["indianexpress.com","www.indianexpress.com"],
 "NASA Science":["science.nasa.gov"],
 "NASA":["www.nasa.gov","science.nasa.gov"],
 "The White House":["www.whitehouse.gov"],
 "GOV.UK":["www.gov.uk"],
 "Reuters":["www.reuters.com"],
 "SEC":["www.sec.gov"],
 "Google":["blog.google"],
 "TikTok Newsroom":["newsroom.tiktok.com"],
 "YouTube Blog":["blog.youtube"],
 "ESA":["www.esa.int"],
 "NBA":["www.nba.com"],
 "NFL":["www.nfl.com"],
 "Associated Press":["apnews.com"],
 "Economic Times":["economictimes.indiatimes.com"],
 "BBC News":["www.bbc.com","bbc.com","www.bbc.co.uk","bbc.co.uk"],
 "The Guardian":["www.theguardian.com","theguardian.com"],
 "CoinDesk":["www.coindesk.com","coindesk.com"],
 "Cointelegraph":["cointelegraph.com","www.cointelegraph.com"],
 "The Block":["www.theblock.co","theblock.co"],
} as const;
export type RealNewsSource=keyof typeof REAL_SOURCE_HOSTS;
export type RealNewsStatus="snapshot"|"fresh"|"stale"|"unavailable";
export interface RealNewsItem {
 id:string;
 source:RealNewsSource;
 title:string;
 url:string;
 /** Exact publisher date if only a date is known; UTC when time is known. */
 publishedAt:string;
 /** Public editorial byline from a feed, not an email address. */
 author?:string;
}
export interface RealNewsFeed {
 version:1;
 kind:"public-real-news";
 status:RealNewsStatus;
 fetchedAt:string|null;
 items:RealNewsItem[];
}
export function unavailableRealNews():RealNewsFeed{return {version:1,kind:"public-real-news",status:"unavailable",fetchedAt:null,items:[]}}
const obj=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const exact=(x:Record<string,unknown>,fields:string[])=>Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k));
function plain(x:unknown,max:number):x is string{return typeof x==="string"&&x.length>0&&x.length<=max&&x.trim()===x&&!/[<>\p{Cc}\p{Cf}]/u.test(x)}
/** Conservative headline-only editorial exclusions, not a claim of exhaustive
 * moderation or verification. Real context is never converted into game events. */
export function publicHeadlineAllowed(title:string):boolean{
 return !/\b(?:killed|killings?|dead|deaths?|died|dies|death toll|injured|wounded|fatalities|victims?|casualt(?:y|ies)|shootings?|shoots|shot|stabbed|slain|gunmen|gunman|bomb(?:ing|s)?|explosions?|blasts?|airstrikes?|missiles?|drone strike|massacre|hostages?|terrorists?|rape|sexual assault|porn(?:ography)?|suicide|self-harm|assassinat\w*|attack(?:ed|s)?|allegedly|allegations?|unconfirmed|rumou?rs?|sources say|accuses?|buy now|sell now|you should buy|you should sell|price targets?|price predictions?|casino|gambling|betting odds|bet on|giveaways?|airdrops?)\b/i.test(title)&&
 !/(?:убиты|убитых|погибли|погибших|число жертв|теракт|стрельб[аы]|бомбардиров|изнасил|порно|самоубий|сексуальн|купите|продавайте|прогноз цены|гарантированная прибыль|букмекер|казино)/iu.test(title);
}
export function isRealNewsSource(x:unknown):x is RealNewsSource{return typeof x==="string"&&Object.hasOwn(REAL_SOURCE_HOSTS,x)}
export function canonicalArticleUrl(source:RealNewsSource,x:unknown):string|null{
 if(typeof x!=="string"||x.length>700||/[\p{Cc}\p{Cf}]/u.test(x))return null;
 try{
  const u=new URL(x),hosts:readonly string[]=REAL_SOURCE_HOSTS[source];
  if(u.protocol!=="https:"||u.port||u.username||u.password||!hosts.includes(u.hostname)||u.pathname.length<2)return null;
  if(/(?:^|\/)(?:redirect|out|click|go-to)(?:\/|$)/i.test(u.pathname))return null;
  u.search="";u.hash="";
  return u.href.length<=512?u.href:null;
 }catch{return null}
}
function validDate(x:unknown,day:boolean):x is string{
 if(typeof x!=="string")return false;
 if(day&&/^20\d\d-\d\d-\d\d$/.test(x)){
  const ms=Date.parse(x+"T00:00:00Z");
  return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===x;
 }
 if(!/^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(x))return false;
 const ms=Date.parse(x);
 return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,19)===x.slice(0,19);
}
export function parseRealNews(value:unknown,now=Date.now()):RealNewsFeed|null{
 if(!obj(value)||!exact(value,["version","kind","status","fetchedAt","items"])||value.version!==1||value.kind!=="public-real-news"||
   typeof value.status!=="string"||!["snapshot","fresh","stale","unavailable"].includes(value.status)||!Array.isArray(value.items)||value.items.length>REAL_NEWS_MAX_ITEMS)return null;
 if(value.status==="unavailable")return value.fetchedAt===null&&value.items.length===0?unavailableRealNews():null;
 if(!validDate(value.fetchedAt,false)||!value.items.length||!Number.isFinite(now)||Date.parse(value.fetchedAt)>now+5*60*1000)return null;
 const items:RealNewsItem[]=[],ids=new Set<string>(),links=new Set<string>();
 for(const x of value.items){
  if(!obj(x)||!exact(x,["id","source","title","url","publishedAt",...(Object.hasOwn(x,"author")?["author"]:[])])||
   typeof x.id!=="string"||!/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,95}$/.test(x.id)||!isRealNewsSource(x.source)||!plain(x.title,REAL_NEWS_MAX_TITLE)||!publicHeadlineAllowed(x.title)||!validDate(x.publishedAt,true))return null;
  if(x.publishedAt.length===10?x.publishedAt>value.fetchedAt.slice(0,10):Date.parse(x.publishedAt)>Date.parse(value.fetchedAt)+5*60*1000)return null;
  if(Object.hasOwn(x,"author")&&(!plain(x.author,100)||/[@]|https?:/i.test(x.author)))return null;
  const url=canonicalArticleUrl(x.source,x.url);
  if(!url||ids.has(x.id)||links.has(url))return null;
  ids.add(x.id);links.add(url);
  items.push({id:x.id,source:x.source,title:x.title,url,publishedAt:x.publishedAt,...(typeof x.author==="string"?{author:x.author}:{})});
 }
 return {version:1,kind:"public-real-news",status:value.status as RealNewsStatus,fetchedAt:value.fetchedAt,items};
}
