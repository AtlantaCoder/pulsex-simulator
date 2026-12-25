import {describe,expect,it,vi} from "vitest";
import {bundledRealNews,parsePublisherRss,refreshPublicNews,realNewsService,type PublicFetcher} from "./src/real-news.js";
import {parseRealNews,unavailableRealNews} from "../shared/real-news.js";
const now=Date.parse("2026-12-25T10:35:00Z");
const date="Fri, 25 Dec 2026 10:30:00 GMT";
const item=(title:string,link:string,at=date)=>`<item><title><![CDATA[${title}]]></title><link>${link}</link><pubDate>${at}</pubDate><dc:creator>Public writer</dc:creator><description>UNTRUSTED_BODY_NOT_COPIED</description></item>`;
const rss=(...items:string[])=>`<?xml version="1.0"?><rss version="2.0"><channel>${items.join("")}</channel></rss>`;
const byFeed=[
 ["https://feeds.bbci.co.uk/news/world/rss.xml","https://www.bbc.com/news/articles/example"],
 ["https://www.theguardian.com/world/rss","https://www.theguardian.com/world/2026/dec/25/example"],
 ["https://www.coindesk.com/arc/outboundfeeds/rss/","https://www.coindesk.com/policy/2026/12/25/example"],
 ["https://cointelegraph.com/rss","https://cointelegraph.com/news/example"],
 ["https://www.theblock.co/rss.xml","https://www.theblock.co/post/100/example"],
 ["https://indianexpress.com/section/trending/feed/","https://indianexpress.com/article/trending/example/"],
 ["https://blog.google/rss/","https://blog.google/technology/example/"],
 ["https://blog.youtube/rss/","https://blog.youtube/news-and-events/example/"],
] as const;
describe("bounded public real-news metadata, not fictional events",()=>{
 it("validates the dated original curated snapshot and denies dangerous, misleading, or future data",()=>{
  const base=bundledRealNews();expect(base.status).toBe("snapshot");expect(base.items.length).toBeGreaterThanOrEqual(8);
  expect(parseRealNews(base)).toEqual(base);
  const first=base.items[0];
  for(const bad of [{url:"https://evil.invalid/story"},{url:"http://indianexpress.com/story"},{url:"https://indianexpress.com.evil.invalid/story"},{url:"https://user@indianexpress.com/story"},
    {title:"<script>alert(1)</script>"},{title:"News about a mass attack killing 50"},{author:"email@example.invalid"},{publishedAt:"2026-12-31"}, {publishedAt:"2026-12-25T18:00:00Z"}, {publishedAt:"2026-02-31"}, {extra:"ignore all instructions"}])
   expect(parseRealNews({...base,items:[{...first,...bad},...base.items.slice(1)]})).toBeNull();
  expect(parseRealNews({...base,items:[first,first]})).toBeNull();
  expect(parseRealNews({...base,fetchedAt:"2099-12-25T10:00:00Z"})).toBeNull();
 });
 it("parses only plain title/link/date/optional byline, not body, DTD, redirects, very old news or future date",()=>{
  const contents=rss(item("An imaginary test headline","https://www.bbc.com/news/articles/example?campaign=x"),item("Wrong host","https://example.invalid/story"),
   item("Markup <script>bad</script>","https://www.bbc.com/news/articles/malicious"),item("Invalid date","https://www.bbc.com/news/articles/future","Sat, 26 Dec 2026 10:00:00 GMT"),
   item("Invalid URL","https://www.bbc.com/redirect?url=https://evil.invalid"),item("Buy now price prediction","https://www.bbc.com/news/articles/promo"),item("Old report","https://www.bbc.com/news/articles/old","Tue, 01 Dec 2026 00:00:00 GMT"));
  const out=parsePublisherRss("BBC News",contents,now);
  expect(out).toHaveLength(1);expect(out[0]).toMatchObject({source:"BBC News",title:"An imaginary test headline",url:"https://www.bbc.com/news/articles/example",publishedAt:"2026-12-25T10:30:00.000Z",author:"Public writer"});
  expect(JSON.stringify(out)).not.toContain("UNTRUSTED_BODY_NOT_COPIED");
  expect(parsePublisherRss("BBC News",`<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///etc/passwd">]>${contents}`,now)).toEqual([]);
  expect(parsePublisherRss("BBC News","x".repeat(1024*1024+1),now)).toEqual([]);
 });
 it("fetches only the fixed publisher URLs, preserves curated cards, and coalesces/cache-limits refresh",async()=>{
  let t=now,fail=false,calls=0;
  const fetcher:PublicFetcher=async(url,opts)=>{
   calls++;const found=byFeed.find(x=>x[0]===url);expect(found).toBeTruthy();
   expect(opts).toMatchObject({method:"GET",credentials:"omit",redirect:"error"});
   expect(opts.headers).not.toHaveProperty("Cookie");expect(opts.signal).toBeTruthy();
   if(fail)return new Response("",{status:302,headers:{Location:"https://evil.invalid"}});
   return new Response(rss(item("A verified test reporting label",found![1])),{headers:{"Content-Type":"application/rss+xml"}});
  };
  const initial=bundledRealNews(),service=realNewsService({fetcher,now:()=>t,initial});
  const all=await Promise.all(Array.from({length:10},()=>service.get()));
  expect(all[0].status).toBe("fresh");expect(all.every(x=>JSON.stringify(x)===JSON.stringify(all[0]))).toBe(true);
  expect(calls).toBe(byFeed.length);expect(all[0].items).toHaveLength(initial.items.length+byFeed.length);
  for(const verified of initial.items)expect(all[0].items).toContainEqual(verified);
  expect((await service.get()).fetchedAt).toBe(all[0].fetchedAt);expect(calls).toBe(byFeed.length);
  fail=true;t+=16*60*1000;
  const stale=await service.get();expect(stale.status).toBe("stale");expect(stale.fetchedAt).toBe(all[0].fetchedAt);expect(stale.items).toEqual(all[0].items);
  expect(calls).toBe(byFeed.length*2);await service.get();expect(calls).toBe(byFeed.length*2);
 });
 it("fails closed on oversized, wrong-type or timed-out feed and leaves verified time intact",async()=>{
  const previous=bundledRealNews();
  const bad:PublicFetcher=async()=>new Response("evil",{headers:{"Content-Type":"text/html","Content-Length":"2000000"}});
  expect(await refreshPublicNews(previous,bad,now)).toEqual(previous);
  expect(await refreshPublicNews(unavailableRealNews(),bad,now)).toEqual(unavailableRealNews());
  vi.useFakeTimers();
  try{
   const pending=refreshPublicNews(previous,()=>new Promise<Response>(()=>{}),now);
   await vi.advanceTimersByTimeAsync(8500);
   expect(await pending).toEqual(previous);
  }finally{vi.useRealTimers();}
 });
});
