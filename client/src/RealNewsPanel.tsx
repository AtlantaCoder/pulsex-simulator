import {useCallback,useEffect,useRef,useState} from 'react';
import {ArrowUpRight,CalendarDays,Globe2,RefreshCw,ShieldCheck} from 'lucide-react';
import type {RealNewsFeed} from '../../shared/real-news';
import {parseRealNews,REAL_NEWS_RAW_URL} from '../../shared/real-news';
import bundled from '../../shared/real-news-snapshot.json';
import {offlineEdition} from './edition';
import {tr,type Lang} from './shared';
import {isFutureNews,newsEffectiveStatus,reconcileRealNews} from './real-news-status';
import './real-news.css';

const unavailable:RealNewsFeed={version:1,kind:'public-real-news',status:'unavailable',fetchedAt:null,items:[]};
const initialFeed=parseRealNews(bundled)??unavailable;
const stamp=(time:string,lang:Lang)=>{
 const locale=lang==='ru'?'ru-RU':'en-GB',dateOnly=/^\d{4}-\d{2}-\d{2}$/.test(time);
 const options:Intl.DateTimeFormatOptions={timeZone:'UTC',day:'2-digit',month:'short',year:'numeric',...(!dateOnly?{hour:'2-digit',minute:'2-digit',hour12:false}:{})};
 return new Date(time).toLocaleString(locale,options)+(dateOnly?'':' UTC');
};
function hostedPage(){
 return offlineEdition&&typeof location!=='undefined'&&location.origin==='https://atlantacoder.github.io'&&/^\/pulsex-simulator\/(?:index\.html)?$/.test(location.pathname);
}
const MAX_FEED_BYTES=256*1024;
async function boundedJSON(response:Response):Promise<unknown>{
 const claimed=response.headers.get('content-length');if(claimed&&Number(claimed)>MAX_FEED_BYTES)throw Error('Feed exceeds limit');
 const reader=response.body?.getReader();if(!reader)throw Error('No readable feed');
 const decoder=new TextDecoder();let bytes=0,text='';
 try{for(;;){const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;if(bytes>MAX_FEED_BYTES){await reader.cancel();throw Error('Feed exceeds limit');}text+=decoder.decode(part.value,{stream:true});}text+=decoder.decode();return JSON.parse(text);}
 finally{reader.releaseLock();}
}
export default function RealNewsPanel({lang}:{lang:Lang}){
 const t=(r:string,e:string)=>tr(lang,r,e),[feed,setFeed]=useState(initialFeed),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 const hosted=hostedPage(),source=hosted?REAL_NEWS_RAW_URL:offlineEdition?null:'/api/real-news',isStatic=!source;
 const request=useRef<AbortController|null>(null);
 const refresh=useCallback(async()=>{
  if(!source||request.current)return;
  const controller=new AbortController();request.current=controller;setBusy(true);setFailed(false);
  const timeout=window.setTimeout(()=>controller.abort(),10_000);
  try{
   const response=await fetch(source,{method:'GET',headers:{Accept:'application/json'},cache:'no-store',credentials:hosted?'omit':'same-origin',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
   if(!response.ok)throw Error('Unavailable');
   const next=parseRealNews(await boundedJSON(response));
   if(!next||isFutureNews(next,Date.now()))throw Error('Invalid public news feed');
   if(request.current!==controller)return;
   if(next.status==='unavailable')setFailed(true);
   setFeed(current=>reconcileRealNews(next,current,Date.now())??current);
  }catch{if(request.current===controller)setFailed(true);}
  finally{clearTimeout(timeout);if(request.current===controller){request.current=null;setBusy(false);}}
 },[source,hosted]);
 useEffect(()=>{
  if(source)void refresh();
  const timer=hosted?window.setInterval(()=>void refresh(),15*60*1000):undefined;
  return ()=>{if(timer!==undefined)clearInterval(timer);request.current?.abort();request.current=null;};
 },[source,hosted,refresh]);
 const effective=newsEffectiveStatus(feed,Date.now());
 const status=effective==='unavailable'?t('Источники недоступны','Sources unavailable'):isStatic?t('Датированный офлайн-снимок источников','Dated offline source snapshot'):effective==='fresh'?t('Источники обновлены','Sources refreshed'):effective==='stale'?t('Последний сохранённый снимок','Last saved snapshot'):t('Проверенный датированный снимок','Verified dated snapshot');
 return <section className="rn-panel" data-testid="real-news-panel" data-status={effective} data-fetched-at={feed.fetchedAt??''} data-offline={isStatic} aria-label={t('Новости реального мира','Real-world news')}>
   <div className="rn-source-bar">
     <div><div className="rn-kicker"><Globe2 size={15}/> REAL / PUBLIC SOURCES</div><h2>{t('Контекст реального мира','Real-world context')}</h2><p>{t('Отдельная лента открытых источников. Эти события не управляют игровыми токенами, NPC, балансом или ценами PulseX.','A separate public-source feed. These events do not control PulseX tokens, NPCs, balances or prices.')}</p></div>
     <div className="rn-status"><ShieldCheck size={15}/><span><strong>{status}</strong><small>{feed.fetchedAt?t('Проверено: ','Checked: ')+stamp(feed.fetchedAt,lang):t('Время проверки недоступно','Check time unavailable')}</small></span></div>
   </div>
   <div className="rn-controls"><span>{t('Только чтение · переход к оригинальному источнику','Read only · open original sources')}</span>{source&&<button type="button" className="rn-refresh" data-testid="real-news-refresh" disabled={busy} onClick={()=>void refresh()}><RefreshCw size={14}/>{busy?t('Проверяем…','Checking…'):t('Обновить источники','Refresh sources')}</button>}</div>
   {failed&&<p className="rn-note" role="status">{t('Новое обновление недоступно. Показываем имеющиеся датированные материалы; это не лента в реальном времени.','Refresh unavailable. Showing existing dated material; this is not a real-time feed.')}</p>}
   {isStatic&&<p className="rn-note">{t('В офлайн-версии используется встроенный датированный снимок; автоматического обновления нет.','The offline edition uses a bundled dated snapshot; it does not refresh automatically.')}</p>}
   {hosted&&<p className="rn-note">{t('Публичная лента обновляется из проверенного снимка источников. При недоступности показываем последний доступный датированный набор.','The public feed refreshes from a verified source snapshot; on failure the last available dated set is shown.')}</p>}
   {feed.items.length?<div className="rn-grid">{feed.items.map(item=><article key={item.id} className="rn-card" data-testid="real-news-item" data-published-at={item.publishedAt} data-source={item.source}>
      <div className="rn-card-meta"><span><CalendarDays size={13}/>{stamp(item.publishedAt,lang)}</span><b>REAL</b></div>
      <span className="rn-source">{item.source}</span><h3>{item.title}</h3>
      <a href={item.url} target="_blank" rel="noopener noreferrer" data-testid="real-news-source">{t('Открыть источник','Open source')}<ArrowUpRight size={14}/></a>
   </article>)}</div>:<div className="rn-empty"><Globe2 size={23}/><h3>{t('Нет доступных проверенных новостей','No verified news available')}</h3><p>{t('Не будем выдумывать заголовки. Вернитесь позже или откройте игровой раздел SIM.','No invented headlines. Check back later or switch to the fictional SIM feed.')}</p></div>}
 </section>;
}
