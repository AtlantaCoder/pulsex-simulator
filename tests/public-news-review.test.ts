/** Independent public news schema and parser boundary. All data here is synthetic. */
import {describe,expect,it} from 'vitest';
import {canonicalArticleUrl,parseRealNews} from '../shared/real-news';
import snapshot from '../shared/real-news-snapshot.json';
import {parsePublisherRss} from '../server/src/real-news';
import {createMarket} from '../engine/src';
const fetchedAt='2026-12-25T10:00:00Z';
const item={id:'review-public-card',source:'NASA Science',title:'Synthetic public context fixture',url:'https://science.nasa.gov/example-research?tracking=removed#anchor',publishedAt:'2026-12-25'};
const feed={version:1,kind:'public-real-news',status:'fresh',fetchedAt,items:[item]};
describe('independent source metadata security and fictional market separation',()=>{
 it('permits only verified source hosts and fixed schema, rejects ambiguous URLs and future publication metadata',()=>{
  expect(parseRealNews(snapshot,Date.parse('2026-12-25T10:30:00Z'))).toBeTruthy();
  expect(parseRealNews({...feed,fetchedAt:'2026-12-26T10:00:00Z'},Date.parse(fetchedAt))).toBeNull();
  const valid=parseRealNews(feed,Date.parse(fetchedAt))!;expect(valid.items[0].url).toBe('https://science.nasa.gov/example-research');
  for(const url of ['http://science.nasa.gov/item','https://science.nasa.gov.example.invalid/item',
    'https://science.nasa.gov@example.invalid/item','https://example.invalid@science.nasa.gov/item',
    'https://science.nasa.gov:444/item','https://science.nasa.gov/redirect/example','https://science.nasa.gov/']){
   expect(canonicalArticleUrl('NASA Science',url)).toBeNull();
   expect(parseRealNews({...feed,items:[{...item,url}]})).toBeNull();
  }
  for(const x of [{publishedAt:'2026-12-26'},{publishedAt:'2026-12-25T12:00:00Z'},{publishedAt:'2026-02-31'},
    {title:'<fake-element>unsafe metadata</fake-element>'},{title:'future\u202Etext'},{author:'demo@example.invalid'},{author:'https://example.invalid'},
    {coinId:'actual-trade-object'},{price:123},{userId:'not-public-source'}]){
   expect(parseRealNews({...feed,items:[{...item,...x}]})).toBeNull();
  }
  expect(parseRealNews({...feed,items:[item,{...item,id:'same-url-different-id'}]})).toBeNull();
  expect(parseRealNews({...feed,items:Array.from({length:25},(_,i)=>({...item,id:'card-'+i,url:'https://science.nasa.gov/article/'+i}))})).toBeNull();
 });
 it('metadata-only RSS parsing does not interpret DTD, markup, embedded network destinations, or future-dated stories',()=>{
  const now=Date.parse(fetchedAt),itemXml=(title:string,link:string,date='Thu, 24 Dec 2026 09:00:00 GMT')=>'<item><title>'+title+'</title><link>'+link+'</link><pubDate>'+date+'</pubDate></item>';
  const safe=itemXml('Synthetic science context','https://www.bbc.com/news/articles/example');
  const xml='<rss><channel>'+safe+itemXml('&lt;fake-element&gt;','https://www.bbc.com/news/articles/markup')+
    itemXml('Unknown authority','https://example.invalid/news')+itemXml('Future fake timestamp','https://www.bbc.com/news/articles/future','Sat, 26 Dec 2026 11:00:00 GMT')+
    '</channel></rss>';
  const before=createMarket('audit-read-only-public-context',{count:3}).seek(130).snapshot();
  const parsed=parsePublisherRss('BBC News',xml,now);expect(parsed).toHaveLength(1);expect(parsed[0].title).toBe('Synthetic science context');
  expect(parsePublisherRss('BBC News','<!DOCTYPE rss [<!ENTITY x "fixture">]>'+xml,now)).toEqual([]);
  expect(createMarket('audit-read-only-public-context',{count:3}).seek(130).snapshot()).toEqual(before);
 });
});
