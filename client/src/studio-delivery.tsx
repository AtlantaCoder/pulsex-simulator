import {CheckCheck, RadioTower} from 'lucide-react';
import type {News} from '@engine';
import {number,time,tr,type Lang} from './shared';
import './studio.css';

export function DeliveryBadge({news,lang,detail=false,receipt=false}:{news:News;lang:Lang;detail?:boolean;receipt?:boolean}){
  const n=news.delivery;
  if(!n)return news.creator==='player'&&news.id.startsWith('sn-')?<span className="st-delivery-legacy">{tr(lang,'Архивная публикация · прежняя модель','Historical dispatch · earlier model')}</span>:null;
  return <div className={'st-delivery'+(detail?' st-delivery-detail':'')} data-testid={receipt?'studio-broadcast-receipt':undefined} data-studio-delivery={news.id} data-recipients={n.recipients} data-pools={n.pools} data-delivered-at={n.at}>
    <span className="st-delivery-line"><RadioTower size={13} aria-hidden="true"/><strong>{number(n.recipients,lang,0)} NPC</strong><span>{tr(lang,'получили сразу','received instantly')}</span><CheckCheck size={14} className="st-delivery-check" aria-hidden="true"/></span>
    {detail&&<><span className="st-delivery-scope">{number(n.pools,lang,0)} {tr(lang,'активных пулов','active pools')} · {time(n.at)} UTC · {tr(lang,'Личная ветка SIM','Private SIM branch')}</span><p>{tr(lang,'Все активные NPC увидели новость в момент публикации, а новые получают её при появлении. Получение не означает покупку, продажу или веру в сообщение.','Every active NPC saw the dispatch at publication. New entrants receive it on arrival. Receipt does not imply a purchase, sale or belief in the headline.')}</p></>}
  </div>;
}
