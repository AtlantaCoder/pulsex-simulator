import {createHash} from "node:crypto";
import {canonicalArticleUrl,parseRealNews,publicHeadlineAllowed,REAL_NEWS_MAX_ITEMS,REAL_NEWS_MAX_TITLE,unavailableRealNews,type RealNewsFeed,type RealNewsItem,type RealNewsSource} from "../../shared/real-news.js";
import snapshot from "../../shared/real-news-snapshot.json";

/** Fixed publisher-operated public RSS endpoints. No caller-supplied URL,
 * credentials, identifying headers, article fetch, redirects or real trading API. */
const SOURCES=[
 {source:"BBC News",url:"https://feeds.bbci.co.uk/news/world/rss.xml"},
 {source:"The Guardian",url:"https://www.theguardian.com/world/rss"},
 {source:"CoinDesk",url:"https://www.coindesk.com/arc/outboundfeeds/rss/"},
 {source:"Cointelegraph",url:"https://cointelegraph.com/rss"},
 {source:"The Block",url:"https://www.theblock.co/rss.xml"},
 {source:"Indian Express",url:"https://indianexpress.com/section/trending/feed/"},
 {source:"Google",url:"https://blog.google/rss/"},
 {source:"YouTube Blog",url:"https://blog.youtube/rss/"},
] as const satisfies readonly {source:RealNewsSource;url:string}[];
type FeedSource=typeof SOURCES[number];
const MAX_BODY_BYTES=1024*1024,FETCH_TIMEOUT_MS=8000,MAX_SOURCE_ITEMS=6;
const CACHE_MS=15*60*1000,FAIL_RETRY_MS=2*60*1000,MAX_ARTICLE_AGE=14*86400*1000;
const ITEM_LIMIT=50;
export const bundledRealNews=():RealNewsFeed=>parseRealNews(snapshot)??unavailableRealNews();
export type PublicFetcher=(url:string,options:RequestInit)=>Promise<Response>;

function xmlText(raw:string,max:number):string|null{
 if(raw.length>max*8)return null;
 let s=raw.trim();
 if(s.startsWith("<![CDATA[")&&s.endsWith("]]>"))s=s.slice(9,-3);
 // Decode only the five predefined XML entities and numeric code points.
 // Never resolve DTD/external entities, and never keep arbitrary XML/HTML.
 s=s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos);/gi,(all,key:string)=>{
  const predefined:Record<string,string>={amp:"&",lt:"<",gt:">",quot:'"',apos:"'"};
  if(Object.hasOwn(predefined,key))return predefined[key];
  if(!key.startsWith("#"))return all;
  const n=key[1].toLowerCase()==="x"?parseInt(key.slice(2),16):parseInt(key.slice(1),10);
  return Number.isInteger(n)&&n>=32&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):"";
 });
 s=s.normalize("NFKC").replace(/\s+/gu," ").trim();
 return s.length&&s.length<=max&&!/[<>\p{Cc}\p{Cf}]/u.test(s)?s:null;
}
function textTag(item:string,tag:string,max:number):string|null{
 // Fixed tag names, linear delimiter extraction; no recursive XML parsing.
 const opening="<"+tag+">",closing="</"+tag+">",a=item.indexOf(opening);
 if(a<0)return null;
 const b=item.indexOf(closing,a+opening.length);
 return b<0?null:xmlText(item.slice(a+opening.length,b),max);
}

/** Metadata-only parser for the known RSS shape. It does not evaluate XML,
 * follow embedded links or accept markup, DTDs or arbitrary entity references. */
export function parsePublisherRss(source:RealNewsSource,xml:string,now=Date.now()):RealNewsItem[]{
 if(xml.length>MAX_BODY_BYTES||/<!DOCTYPE|<!ENTITY/i.test(xml)||!/<rss(?:\s|>)/i.test(xml))return [];
 const out:RealNewsItem[]=[],seen=new Set<string>();
 let start=0;
 for(let i=0;i<ITEM_LIMIT&&out.length<MAX_SOURCE_ITEMS;i++){
  const a=xml.indexOf("<item>",start);if(a<0)break;
  const b=xml.indexOf("</item>",a+6);if(b<0)break;
  start=b+7;const item=xml.slice(a+6,b);
  const title=textTag(item,"title",REAL_NEWS_MAX_TITLE);
  const link=canonicalArticleUrl(source,textTag(item,"link",700));
  const date=textTag(item,"pubDate",100);
  if(!title||!publicHeadlineAllowed(title)||!link||!date||seen.has(link))continue;
  const ms=Date.parse(date);
  if(!Number.isFinite(ms)||ms>now+5*60*1000||ms<now-MAX_ARTICLE_AGE)continue;
  const author=textTag(item,"dc:creator",100)??textTag(item,"author",100);
  seen.add(link);
  out.push({id:"rss-"+createHash("sha256").update(source+"\n"+link).digest("hex").slice(0,27),source,title,url:link,
   publishedAt:new Date(ms).toISOString(),...(author&&!/[@]|https?:/i.test(author)?{author}:{})});
 }
 return out;
}

async function bodyBounded(res:Response):Promise<string>{
 const declared=res.headers.get("content-length");
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>MAX_BODY_BYTES))throw Error("FEED_SIZE");
 if(!res.body)throw Error("FEED_EMPTY");
 const reader=res.body.getReader(),chunks:Uint8Array[]=[];let total=0;
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;
   if(total>MAX_BODY_BYTES){await reader.cancel();throw Error("FEED_SIZE")}chunks.push(value)}
 }finally{reader.releaseLock()}
 const bytes=new Uint8Array(total);let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
 return new TextDecoder("utf-8",{fatal:true}).decode(bytes);
}
async function fetchPublisher(source:FeedSource,fetcher:PublicFetcher,now:number):Promise<RealNewsItem[]>{
 const controller=new AbortController();let timer:ReturnType<typeof setTimeout>;
 const deadline=new Promise<never>((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error("FEED_TIMEOUT"))},FETCH_TIMEOUT_MS)});
 try{
  const load=(async()=>{
   const response=await fetcher(source.url,{method:"GET",redirect:"error",credentials:"omit",signal:controller.signal,
    headers:{Accept:"application/rss+xml, application/xml, text/xml","User-Agent":"PulseX public context feed (metadata only)"}});
   if(!response.ok||response.redirected||(response.url&&response.url!==source.url))throw Error("FEED_RESPONSE");
   const contentType=(response.headers.get("content-type")??"").split(";")[0].trim().toLowerCase();
   if(!["application/rss+xml","application/xml","text/xml","application/atom+xml"].includes(contentType))throw Error("FEED_TYPE");
   return parsePublisherRss(source.source,await bodyBounded(response),now);
  })();
  return await Promise.race([load,deadline]);
 }finally{clearTimeout(timer!);controller.abort()}
}
function timestamp(item:RealNewsItem){return Date.parse(item.publishedAt.length===10?item.publishedAt+"T00:00:00Z":item.publishedAt)}
function stale(previous:RealNewsFeed):RealNewsFeed{
 return previous.status==="fresh"||previous.status==="stale"?{...previous,status:"stale"}:previous;
}

/** One bounded read-only refresh. Failure, older sources or invalid XML preserve
 * the verified prior data, never fabricate events or a new verification time. */
export async function refreshPublicNews(previous:RealNewsFeed,fetcher:PublicFetcher=fetch,now=Date.now()):Promise<RealNewsFeed>{
 const result=await Promise.allSettled(SOURCES.map(s=>fetchPublisher(s,fetcher,now)));
 const incoming=result.flatMap(r=>r.status==="fulfilled"?r.value:[]);
 if(!incoming.length)return stale(previous);
 const latestOld=previous.items.reduce((v,i)=>Math.max(v,timestamp(i)),0);
 if(incoming.every(i=>timestamp(i)<latestOld))return stale(previous);
 // Keep the explicit verified creator/platform/science/regulation context
 // visible under rolling world/crypto headlines. Dates are never refreshed
 // from the curated snapshot. Use remaining spaces for varied recent reports.
 const pinned=bundledRealNews().items.slice(0,10),unique=new Map<string,RealNewsItem>();
 for(const item of [...pinned,...previous.items,...incoming])if(!unique.has(item.url))unique.set(item.url,item);
 const order=(a:RealNewsItem,b:RealNewsItem)=>timestamp(b)-timestamp(a)||a.id.localeCompare(b.id);
 const candidates=[...unique.values()].sort(order),selected=new Map(pinned.map(i=>[i.url,i]));
 for(let round=0;round<2;round++)for(const {source} of SOURCES){
  if(selected.size>=REAL_NEWS_MAX_ITEMS)break;
  const item=candidates.find(x=>x.source===source&&!selected.has(x.url));
  if(item)selected.set(item.url,item);
 }
 for(const item of candidates){if(selected.size>=REAL_NEWS_MAX_ITEMS)break;if(!selected.has(item.url))selected.set(item.url,item)}
 const items=[...selected.values()].sort(order);
 if(!items.some(x=>incoming.some(i=>i.url===x.url)))return stale(previous);
 return parseRealNews({version:1,kind:"public-real-news",status:"fresh",fetchedAt:new Date(now).toISOString(),items},now)??stale(previous);
}

export interface RealNewsService {get():Promise<RealNewsFeed>}
export function realNewsService(opts:{fetcher?:PublicFetcher;now?:()=>number;initial?:RealNewsFeed}={}):RealNewsService{
 const now=opts.now??Date.now;
 let cache=opts.initial??bundledRealNews(),nextAttempt=0,inflight:Promise<RealNewsFeed>|null=null;
 return {async get(){
  if(inflight)return inflight;
  if(now()<nextAttempt)return cache;
  inflight=refreshPublicNews(cache,opts.fetcher,now()).then(next=>{
   cache=next;nextAttempt=now()+(next.status==="fresh"?CACHE_MS:FAIL_RETRY_MS);return cache;
  }).finally(()=>{inflight=null});
  return inflight;
 }};
}
