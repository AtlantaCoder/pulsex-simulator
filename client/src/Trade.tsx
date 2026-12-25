import { useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowDownLeft, ArrowUpRight, Check, ChevronRight, Coins, ReceiptText, Wallet } from 'lucide-react';
import type { Coin } from '@engine';
import { CURRENT_TRADE_MODEL, initialTradeAccount, quoteTrade, markPosition } from '../../engine/src/trading';
import type { TradeFill, TradeOrder, TradeSide } from '../../engine/src/trade-types';
import { market, submitTrade, useWorld } from './data';
import { moment, number, type Lang } from './shared';
import './trade.css';

const money=(n:number,lang:Lang)=>'$'+new Intl.NumberFormat(lang==='ru'?'ru-RU':'en-US',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n);
const unit=(n:number,lang:Lang)=>number(n,lang,n<0.01?8:6);
const signed=(n:number,lang:Lang)=>(n>=0?'+':'−')+money(Math.abs(n),lang);
const quotePrice=(n:number,lang:Lang)=>n>0&&n<1e-8?n.toExponential(4):unit(n,lang);
const exactOwned=(quantity:number)=>quantity.toFixed(6).replace(/\.?0+$/,'');
const errText=(code:string,ru:boolean,side?:TradeSide):string=>{
  if(side==='sell'&&code==='TOO_SMALL')return ru?'После округления и комиссии чистое поступление меньше 1 цента SIM либо операция не представима. Токены не списаны.':'Net proceeds after rounding and fees are below one SIM cent, or the operation cannot be represented. No tokens were deducted.';
  if(side==='sell'&&code==='LIMIT')return ru?'Расчёт выходит за безопасный числовой диапазон игрового счёта.':'The settlement exceeds the simulated account’s safe numeric range.';

  const errors:Record<string,[string,string]>={
    INVALID_ORDER:['Введите положительное число: до 2 знаков для $ SIM, до 6 для токенов.','Enter a positive number: up to 2 decimals for SIM cash, 6 for tokens.'],
    INSUFFICIENT_CASH:['Недостаточно игровых средств.','Not enough SIM cash.'],
    INSUFFICIENT_TOKENS:['Недостаточно токенов для продажи.','Not enough tokens to sell.'],
    TOO_SMALL:['Объём меньше минимального лота.','Below the minimum simulated lot.'],
    LIMIT:['Заявка превышает лимит ликвидности или счёта. Уменьшите объём.','Order exceeds available depth or account limit. Reduce the size.'],
    PRICE_LIMIT:['Цена изменилась сильнее допуска. Проверьте новую котировку.','Price moved beyond your protection limit. Review a new quote.'],
    STALE_ORDER:['Баланс изменился. Проверьте новый расчёт.','Balance changed. Review a new quote.'],
    EXPIRED:['Расчёт устарел. Запросите новый.','Quote expired. Review a new quote.'],
    INVALID_MARKET:['По этой монете сейчас нет котировки.','No quote is available for this coin.'],
    BAD_STATE:['Сохранённые данные повреждены. Сделка не выполнена.','Saved data is invalid. No order was placed.'],
    NO_STORAGE:['Браузер не разрешил безопасно сохранить сделку.','The browser could not safely save this order.'],
    OFFLINE:['Для сделки в аккаунте нужно соединение с сервером.','Reconnect to place an account order.'],
    IDENTITY_CHANGED:['Аккаунт изменился. Проверьте текущий портфель.','Account changed. Check your current portfolio.'],
    DUPLICATE_CONFLICT:['Идентификатор заявки уже занят. Обновите расчёт.','Order ID conflict. Review a new quote.'],
  };
  return (errors[code]||['Нет подтверждения. Сначала проверьте историю сделок.','No confirmation received. Check fill history before retrying.'])[ru?0:1];
};
export function BalanceBadge(){
  const cash=useWorld(x=>x.progress.trading?.cash), lang=useWorld(x=>x.progress.settings.language);
  return <span data-testid="trade-balance" className="sim-badge" title={lang==='ru'?'Игровые средства. Открыть портфель':'SIM cash. Open portfolio'}><Wallet size={13}/><b>{cash===undefined?'…':money(cash,lang)}</b><small>SIM</small></span>;
}

export function TradeTicket({coin:requested}:{coin:Coin}){
  const progress=useWorld(x=>x.progress), snapshot=useWorld(x=>x.snapshot), user=useWorld(x=>x.user), status=useWorld(x=>x.status), busy=useWorld(x=>x.busy);
  const coin=snapshot.coins.find(c=>c.id===requested.id)||market().detail(requested.id)?.coin||requested;
  const a=progress.trading??initialTradeAccount(),lang=progress.settings.language, ru=lang==='ru',t=(r:string,e:string)=>ru?r:e;
  const [side,setSide]=useState<TradeSide>('buy'),[amount,setAmount]=useState('25'),[error,setError]=useState(''),[receipt,setReceipt]=useState<TradeFill|null>(null);
  const [review,setReview]=useState<{order:TradeOrder;fill:TradeFill;actor:string;created:number}|null>(null);
  const [pending,setPending]=useState(false);const sending=useRef(false);
  const owned=a.positions.find(p=>p.coinId===coin.id)?.quantity||0, active=snapshot.coins.some(c=>c.id===coin.id), actor=user?.id||'guest';
  const parsed=/^\d+(?:[.,]\d{0,6})?$/.test(amount.trim())?Number(amount.trim().replace(',','.')):NaN;
  const order:TradeOrder={id:'preview-quote-0001',revision:a.revision,coinId:coin.id,side,amount:parsed};
  let preview:TradeFill|undefined, issue='';
  if(!active && side==='buy')issue='INVALID_MARKET';
  else if(user && status!=='live')issue='OFFLINE';
  else if(!Number.isFinite(parsed)||parsed<=0)issue='INVALID_ORDER';
  else try{preview=quoteTrade(a,order,{...coin,impactTime:snapshot.time},snapshot.time);}catch(e){issue=(e as {code?:string}).code||'INVALID_ORDER';}
  const clear=()=>{setReview(null);setReceipt(null);setError('');};
  const choose=(s:TradeSide)=>{clear();setSide(s);setAmount(s==='buy'?'25':owned?exactOwned(owned):'');};
  const fraction=(p:number)=>{
    clear();
    if(side==='sell'){
      // Exact integer token lots, never a quote/liquidity-based maximum.
      const all=Math.round(owned*1e6),selected=p===100?all:Number(BigInt(all)*BigInt(p)/100n);
      setAmount(exactOwned(selected/1e6));return;
    }
    const max=a.cash;setAmount(String(p===100?max:Math.floor(max*100*p/100+1e-8)/100));
  };
  const confirm=async()=>{
    if(!review||sending.current)return;
    if(Date.now()-review.created>60000){setError('EXPIRED');setReview(null);return;}
    sending.current=true;setPending(true);setError('');
    try {
      const result=await submitTrade(review.order,review.actor);
      if(result.fill){setReceipt(result.fill);setReview(null);}
      else{setError(result.error||'UNKNOWN');if(result.error&&['LIMIT','PRICE_LIMIT','TOO_SMALL','STALE_ORDER','DUPLICATE_CONFLICT','INVALID_MARKET','INSUFFICIENT_CASH','INSUFFICIENT_TOKENS','IDENTITY_CHANGED'].includes(result.error))setReview(null);}
    } finally {sending.current=false;setPending(false);}
  };
  const makeReview=()=>{
    if(!preview||issue||busy||pending)return;
    const id=crypto.randomUUID?.()||('order-'+Date.now().toString(36)+'-'+Array.from(crypto.getRandomValues(new Uint32Array(2))).join('-'));
    clear();setReview({order:{...order,id,limitPrice:side==='buy'?preview.price*1.01:Math.max(1e-12,preview.price*.99)},fill:preview,actor,created:Date.now()});
  };
  const q=review?.fill||receipt||preview,mark=q?.amm?q.referencePrice*q.amm.flow.factor**2:undefined;
  const largeSell=side==='sell'&&q&&(q.impactBps>=1000||(mark!==undefined&&mark<q.referencePrice*.8));
  return <section id="sim-trade-ticket" tabIndex={-1} data-testid="trade-ticket" className={'sim-ticket '+(side==='buy'?'is-buy':'is-sell')}>
    <div className="sim-kicker"><span className="sim-dot"/>{t('ИГРОВОЙ ТЕРМИНАЛ','SIM EXCHANGE')}<span>SIM</span></div>
    <h2>{t('Рыночная заявка','Market order')}</h2>
    <div className="sim-sides" role="group" aria-label={t('Направление сделки','Order side')}>
      <button data-testid="trade-buy" disabled={pending} aria-pressed={side==='buy'} onClick={()=>choose('buy')}>{t('Купить','Buy')}</button>
      <button data-testid="trade-sell" disabled={pending} aria-pressed={side==='sell'} onClick={()=>choose('sell')}>{t('Продать','Sell')}</button>
    </div>
    <div className="sim-available" data-owned={owned}><span>{t('Доступно','Available')}</span><strong>{side==='buy'?money(a.cash,lang)+' SIM':unit(owned,lang)+' '+coin.ticker}</strong></div>
    <label className="sim-input-label" htmlFor="trade-amount">{side==='buy'?t('Бюджет с комиссией','Budget including fee'):t('Количество токенов','Token quantity')}</label>
    <div className="sim-input"><input id="trade-amount" data-testid="trade-amount" inputMode="decimal" autoComplete="off" maxLength={24} value={amount} disabled={pending||!!review} onChange={e=>{clear();setAmount(e.target.value);}}/><span>{side==='buy'?'$ SIM':coin.ticker}</span></div>
    <div className="sim-fractions">{[25,50,100].map(p=><button data-testid={'trade-fraction-'+p} key={p} disabled={pending||!!review||(side==='sell'&&owned<=0)} onClick={()=>fraction(p)} title={side==='sell'&&p===100?t('Выбрать всё количество в позиции','Select the entire owned position'):undefined} data-exact-owned={side==='sell'&&p===100?owned:undefined}>{p}%</button>)}</div>
    {q && <dl className="sim-quote" data-quote-state={receipt&&!review?"filled":review?"review":"preview"}>
      <div><dt>{t('Цена исполнения','Fill price')}</dt><dd>{quotePrice(q.price,lang)} SIM</dd></div>
      <div><dt>{t('Проскальзывание','Execution slippage')}</dt><dd data-testid="trade-slippage" data-value={q.impactBps/100}>{number(q.impactBps/100,lang,3)}%</dd></div>
      {mark!==undefined&&<div><dt>{t('Цена пула после заявки','Pool mark after order')}</dt><dd data-testid="trade-pool-mark" data-value={mark}>{quotePrice(mark,lang)} SIM</dd></div>}
      {side==='sell'&&<div><dt>{t('Сумма до комиссии','Gross proceeds')}</dt><dd data-testid="trade-gross" data-value={q.gross}>{money(q.gross,lang)} SIM</dd></div>}
      <div><dt>{t('Комиссия','Fee')} · 0.20%</dt><dd data-testid="trade-fee" data-value={q.fee}>{money(q.fee,lang)} SIM</dd></div>
      <div className="sim-result"><dt>{side==='buy'?t('Токенов к получению','Tokens received'):t('К зачислению','Net proceeds')}</dt><dd data-testid={side==='sell'?'trade-net-proceeds':undefined} data-value={side==='sell'?q.cashDelta:undefined}>{side==='buy'?unit(q.quantity,lang)+' '+coin.ticker:money(q.cashDelta,lang)+' SIM'}</dd></div>
    </dl>}
    {largeSell&&<p className="sim-illiquid-note" data-testid="trade-sell-impact-alert" role="note"><AlertCircle size={14}/><span>{t('Большое влияние на цену игрового пула. Сумма к зачислению рассчитывается по доступным резервам и может быть значительно ниже оценки позиции до продажи.','Large simulated price impact. Proceeds are calculated from available pool reserves and can be much lower than the position’s pre-sale mark value.')}</span></p>}
    {side==='sell'&&(error||issue)==='TOO_SMALL'&&!receipt&&<small data-testid="trade-sell-lot-note" className="sim-explain">{t('Лимита объёма по ликвидности нет. Минимальное положительное поступление — 0,01 SIM после округления и комиссии.','There is no liquidity-based size cap. The minimum positive net settlement is 0.01 SIM after rounding and fees.')}</small>}
    {review ? <>
      <p className="sim-explain">{side==='sell'?t('Проверьте расчёт. Защита продажи не допускает цену исполнения ниже 99% показанной средней цены.','Review the quote. Sell protection prevents execution below 99% of the shown average fill price.'):t('Проверьте расчёт. Защита покупки не допускает цену выше 101% показанной средней цены.','Review the quote. Buy protection prevents execution above 101% of the shown average fill price.')}</p>
      <button data-testid="trade-confirm" className="sim-order" disabled={pending||busy} onClick={()=>void confirm()}>{pending?t('Исполнение…','Processing…'):t('Подтвердить ','Confirm ')+(side==='buy'?t('покупку','buy'):t('продажу','sell'))}</button>
      <button className="sim-cancel" disabled={pending} onClick={clear}>{t('Изменить заявку','Edit order')}</button>
    </>:<button data-testid="trade-review" className="sim-order" disabled={!preview||!!issue||pending||busy} onClick={makeReview}>{side==='buy'?t('Рассчитать покупку','Review buy'):t('Рассчитать продажу','Review sell')} <ChevronRight size={14}/></button>}
    {receipt?<div className="sim-receipt" data-testid="trade-receipt" role="status"><Check size={14}/><span><b>{t('Исполнено','Filled')}</b> · {unit(receipt.quantity,lang)} {receipt.ticker}<br/>{signed(receipt.cashDelta,lang)} SIM · {quotePrice(receipt.price,lang)} SIM/{receipt.ticker}</span></div>:null}
    {(error||(!review&&issue&&!receipt)) && <p className="sim-error" data-testid="trade-error" role="status">{errText(error||issue,ru,side)}</p>}
    <p className="sim-explain">{!active?t('Архив: только закрытие позиции через ваш замороженный пул; торговля NPC завершена. ','Archived: liquidate only against your private frozen pool; NPC trading has ended. '):''}{t('Заявка изменяет ваш личный виртуальный пул и график. Только игровые $ SIM; пополнений и вывода нет.','Your order moves your personal simulated pool and chart. Fictional $ SIM only; no deposits or withdrawals.')}</p>
  </section>;
}

export function TradePortfolio({openCoin}:{openCoin:(id:string)=>void}){
  const a=useWorld(x=>x.progress.trading),lang=useWorld(x=>x.progress.settings.language),snap=useWorld(x=>x.snapshot);
  const [showAll,setShowAll]=useState(false),ru=lang==='ru',t=(r:string,e:string)=>ru?r:e;
  const rows=useMemo(()=>{
    const active=new Map(snap.coins.map(c=>[c.id,c]));
    return (a?.positions||[]).map(p=>{const c=active.get(p.coinId) || market().detail(p.coinId)?.coin;let value:number|null=null; if(c) try{value=markPosition(p,c.price).value;}catch{/* Unrepresentable mark is unavailable, not zero. */} return {p,price:c?.price,value,active:active.has(p.coinId)};});
  },[a,snap]);
  if(!a)return null;
  const legacyAMM=(a.marketFlow??[]).some(f=>f.model!==CURRENT_TRADE_MODEL)||a.history.some(f=>f.amm?.flow.model!==CURRENT_TRADE_MODEL);
  const marked=rows.every(r=>r.value!==null), assets=rows.reduce((v,r)=>v+Math.round((r.value||0)*100),0)/100,cost=rows.reduce((v,r)=>v+Math.round(r.p.cost*100),0)/100, pnl=Math.round((assets-cost)*100)/100;
  return <section className="sim-wallet" data-testid="trade-wallet">
    <div className="sim-kicker"><span className="sim-dot"/>{t('ИГРОВОЙ СЧЁТ','SIMULATED ACCOUNT')}<span>SIM</span></div>
    <h2>{t('Торговый портфель','Trading portfolio')}</h2><p>{t('Стартовый баланс $500 SIM выдаётся один раз. Оценка по текущей цене пула, не гарантированная сумма продажи.','Each game starts with $500 SIM once. Equity uses the pool mark, not guaranteed sale proceeds.')}</p>
    {a.guestGrant&&<p className="sim-explain" data-testid="studio-grant-receipt"><strong>{t('Бонус студии','Studio bonus')}: +1&nbsp;000 SIM $</strong> · {t('зачислен один раз на этот гостевой кошелёк; не входит в торговую прибыль.','credited once to this guest wallet; not trading P&L.')}</p>}
    {legacyAMM&&<p className="sim-explain">{t('Рынок 1.8: прежние сделки и баланс сохранены. Позиции оценены по новой модели NPC. Старые сделки не рисуются поверх нового графика. Обновите старые вкладки: после переноса их новые заявки не меняют этот портфель.','Market 1.8: old receipts and cash are preserved; open positions are re-marked using the new NPC model. Legacy swaps are not replayed on the new chart. Reload any old tabs: their later local trades do not change this wallet.')}</p>}
    <div className="sim-metrics">
      <div><span>{t('Стоимость счёта','Account equity')}</span><b data-testid="trade-equity">{marked?money(a.cash+assets,lang):'—'}</b></div>
      <div><span>{t('Свободно · SIM','Available · SIM')}</span><b>{money(a.cash,lang)}</b></div>
      <div><span>{t('Открытый P&L','Unrealized P&L')}</span><b className={pnl<0?'sim-down':'sim-up'}>{marked?signed(pnl,lang):'—'}</b></div>
      <div><span>{t('Закрытый P&L','Realized P&L')}</span><b className={a.realized<0?'sim-down':'sim-up'}>{signed(a.realized,lang)}</b></div>
    </div>
    <section className="sim-section" data-testid="trade-holdings"><h3><Coins size={15}/>{t('Позиции','Positions')}<small>{rows.length}</small></h3>
      {rows.length? <div className="sim-holdings">{rows.map(({p,value,active})=><button key={p.coinId} onClick={()=>openCoin(p.coinId)}>
        <span><strong>{p.ticker}</strong><small>{unit(p.quantity,lang)} {t('ток.','tokens')}{active?'':' · '+t('архив','archived')}</small></span>
        <span><small>{t('Средняя цена','Avg. cost')}</small>{unit(p.cost/p.quantity,lang)} SIM</span>
        <span><strong>{value===null?'—':money(value,lang)}</strong><small className={(value||0)<p.cost?'sim-down':'sim-up'}>{value===null?'—':signed(value-p.cost,lang)}</small></span>
        <ChevronRight size={14}/></button>)}</div>:<div className="sim-empty">{t('Пока нет токенов. Откройте проект и оформите первую игровую покупку.','No tokens yet. Open a project to make your first simulated purchase.')} <button onClick={()=>openCoin(snap.coins[0]?.id||'')}>{t('Выбрать монету','Explore a coin')} <ArrowUpRight size={13}/></button></div>}
    </section>
    <section className="sim-section" data-testid="trade-history"><h3><ReceiptText size={15}/>{t('История сделок','Fill history')}<small>{a.history.length}</small></h3>
      {a.history.length?<>{(showAll?a.history:a.history.slice(0,5)).map(f=><div className="sim-fill" key={f.id}>
        {f.side==='buy'?<ArrowDownLeft size={16} className="sim-up"/>:<ArrowUpRight size={16} className="sim-down"/>}
        <span><strong>{f.side==='buy'?t('Покупка','Buy'):t('Продажа','Sell')} · {f.ticker}{f.amm?!f.amm.flow.model?' · v1.2':'':' · v1.1'}</strong><small>{moment(f.time,lang)} UTC · {unit(f.quantity,lang)} × {unit(f.price,lang)} SIM</small></span>
        <span><strong>{signed(f.cashDelta,lang)} SIM</strong><small>{t('Комиссия','Fee')}: {money(f.fee,lang)}</small></span>
      </div>)}{a.history.length>5&&<button className="sim-more" onClick={()=>setShowAll(!showAll)}>{showAll?t('Свернуть','Show fewer'):t('Вся история','Show all fills')}</button>}</>:<div className="sim-empty">{t('Здесь появятся цена исполнения, объём и комиссия ваших сделок.','Your fills, sizes and simulated fees appear here after an order.')}</div>}
    </section>
  </section>;
}
