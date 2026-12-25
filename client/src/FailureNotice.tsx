import {ShieldAlert} from 'lucide-react';
import type {Coin} from '@engine';
import {translateEngineText} from '@engine';
import {moment,tr,type Lang} from './shared';
import './population.css';

export default function FailureNotice({coin,lang,openResearch}:{coin:Coin;lang:Lang;openResearch?:()=>void}){
 const f=coin.failure;if(!f)return null;
 const titles={ 'liquidity-loss':['Потеря ликвидности / риск rug pull','Liquidity loss / rug-pull risk'], 'abandoned':['Заброшенный проект','Abandoned project'], 'confidence-collapse':['Падение доверия','Confidence collapse']} as const;
 return <section className={'cp-failure '+f.phase} data-testid="coin-failure" data-kind={f.kind} data-phase={f.phase} data-event-at={f.time}>
   <header><ShieldAlert size={16}/>{tr(lang,titles[f.kind][0],titles[f.kind][1])} · {f.phase==='resolved'?tr(lang,'Событие SIM','SIM event'):tr(lang,'Предупреждение SIM','SIM warning')}</header>
   <p>{translateEngineText(f.explanation,lang)}</p>
   <small>{moment(f.time,lang)} UTC · {tr(lang,'Вымышленный сценарий, не утверждение о реальном проекте и не инструкция по мошенничеству.','Fictional scenario, not a claim about a real project or instructions for fraud.')}</small>
   {openResearch&&<button type="button" className="cp-failure-link" onClick={openResearch}>{tr(lang,'Проверить признаки в игре','Inspect in-game evidence')} →</button>}
 </section>;
}
