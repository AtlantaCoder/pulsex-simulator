import {useEffect,useRef,useState} from 'react';
import {ReceiptText,Wallet,X} from 'lucide-react';
import {redeemGuestStudioBonus,useWorld} from './data';
import {offlineEdition} from './edition';
import {number} from './shared';
import './studio-bonus.css';

type Phase='idle'|'ready'|'pending'|'claimed'|'already'|'invalid'|'unavailable';
/** The credential is a fragment, never a request parameter. Consume it before
 * opening the dialog and never put it in React state, telemetry, or storage. */
export default function StudioBonus(){
 const [phase,setPhase]=useState<Phase>('idle');
 const secret=useRef(''), dialog=useRef<HTMLDialogElement>(null), busy=useRef(false), serial=useRef(0);
 const lang=useWorld(x=>x.progress.settings.language),cash=useWorld(x=>x.progress.trading?.cash);
 const t=(ru:string,en:string)=>lang==='ru'?ru:en;
 useEffect(()=>{
  const capture=()=>{
   if(!location.hash.startsWith('#bonus='))return;
   const value=location.hash.slice(7);
   history.replaceState(null,'',location.pathname+location.search+'#portfolio');
   // Notify the hash router after replaceState without adding an extra history entry.
   queueMicrotask(()=>window.dispatchEvent(new Event('hashchange')));
   secret.current=value.length>0&&value.length<=256?value:'';
   serial.current++;busy.current=false;
   setPhase(!offlineEdition?'unavailable':secret.current?'ready':'invalid');
  };
  capture();window.addEventListener('hashchange',capture);return ()=>window.removeEventListener('hashchange',capture);
 },[]);
 useEffect(()=>{const d=dialog.current;if(!d)return;if(phase!=='idle'&&!d.open)d.showModal();else if(phase==='idle'&&d.open)d.close();},[phase]);
 const close=()=>{if(busy.current)return;secret.current='';setPhase('idle');};
 const claim=async()=>{
  if(busy.current||phase!=='ready'||!secret.current)return;
  busy.current=true;const id=serial.current;setPhase('pending');
  try{const result=await redeemGuestStudioBonus(secret.current);if(id===serial.current){secret.current='';setPhase(result);}}
  catch{if(id===serial.current){secret.current='';setPhase('unavailable');}}
  finally{if(id===serial.current)busy.current=false;}
 };
 const status:Partial<Record<Phase,string>>={claimed:t('Бонус зачислен на ваш гостевой баланс.','Bonus added to your guest balance.'),already:t('Этот кошелёк уже получил бонус. Повторного начисления нет.','This wallet already received the bonus. No additional credit was added.'),invalid:t('Ссылка не подходит. Баланс не изменён.','This link is not valid. Your balance has not changed.'),unavailable:t('Бонус доступен только в гостевой версии с надёжным хранилищем браузера. Начисление не подтверждено.','This bonus requires the guest edition and working browser storage. No credit was confirmed.')};
 return <dialog ref={dialog} className="px-bonus" aria-labelledby="px-bonus-title" onCancel={e=>{if(busy.current)e.preventDefault();else close();}}>
   <div className="bonus-overline"><span><ReceiptText size={14}/> PULSEX / SIM CREDIT</span><button className="px-iconbtn" aria-label={t('Закрыть','Close')} disabled={busy.current} onClick={close}><X size={16}/></button></div>
   <h2 id="px-bonus-title">{t('Бонус студии','Studio bonus')}</h2><strong className="bonus-amount">+1&nbsp;000 <small>SIM $</small></strong>
   {phase==='ready'||phase==='pending'?<p>{t('Добавить 1 000 игровых долларов к текущему гостевому кошельку? Баланс и позиции сохранятся. Один раз для этого кошелька.','Add 1,000 game dollars to the current guest wallet? Your existing balance and positions are retained. Once per wallet.')}</p>:<p role="status">{status[phase]}</p>}
   {cash!==undefined&&<div className="bonus-balance"><span><Wallet size={15}/> {t('Текущий баланс','Current balance')}</span><b>{number(cash,lang,2)} SIM $</b></div>}
   {phase==='ready'||phase==='pending'?<button className="px-btn bonus-go" onClick={claim} disabled={phase==='pending'}>{phase==='pending'?t('Проверка…','Checking…'):t('Получить 1 000 SIM $','Claim 1,000 SIM $')}</button>:<button className="px-btn bonus-go" onClick={close}>{t('Закрыть','Close')}</button>}
   <small className="bonus-foot">{t('Только для игры. Не обменивается на деньги.','For simulation only. Cannot be exchanged for money.')}</small>
 </dialog>;
}
