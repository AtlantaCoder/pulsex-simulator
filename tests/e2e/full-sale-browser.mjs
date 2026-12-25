// ARCHIVAL v1.7.1 verification: use the original 9383bd6 checkout and exact v1.7.1 guest HTML.
// Final v1.7.1 real Chromium. Mobile upgrades authentic v1.7 large position;
// desktop (PULSE_FRESH=1) accumulates a new position via actual in-game buys.
import {readFile,mkdir,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';import {createServer} from 'node:http';import assert from 'node:assert/strict';import {chromium,expect as baseExpect} from '@playwright/test';
const fresh=process.env.PULSE_FRESH==='1',viewport=process.env.PULSE_DESKTOP==='1'?[1366,768]:[390,844],expect=baseExpect.configure({timeout:45000}),digest=b=>createHash('sha256').update(b).digest('hex');
const previous=await readFile(process.env.PULSE_PREVIOUS_HTML),current=await readFile(process.env.PULSE_OFFLINE_HTML||'dist-offline/PulseX-Offline.html');assert.equal(digest(previous),'f60bbcda414556420ea78661ff10afa894009077064ff2cda29059da12bc70a2');
const fixture=JSON.parse(await readFile('engine/fixtures/v17-full-sale-qa.json','utf8')),coin=fixture.coinId,replay={id:'00000000-0000-4000-8000-000000000033',label:'Prior 1.7 sale research frame',seed:fixture.seed,tick:fixture.tick,model:'crowd-4'},research={watchlist:[coin],portfolio:[],notes:{[coin]:'Synthetic prior research note'},studied:[],investigations:[],replays:[replay],settings:{language:'ru',layout:'default',lowPower:false},xp:0,level:1,tutorial:false};
let doc=fresh?current:previous;const route='/pulsex-simulator/',srv=createServer((req,res)=>{if(req.url!==route){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(doc)});await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+srv.address().port+route;
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage']});const out=process.env.PULSE_QA_ARTIFACTS||'test-results/full-sale';await mkdir(out,{recursive:true});
try{
 const ctx=await b.newContext({viewport:{width:viewport[0],height:viewport[1]},isMobile:viewport[0]<500,hasTouch:viewport[0]<500,locale:'ru-RU'});await ctx.addInitScript(({f,research,fresh})=>{if(location.origin.startsWith('http')&&!localStorage.getItem('pulse-fixture-applied')){localStorage.setItem('pulse-fixture-applied','yes');if(!fresh){localStorage.setItem('pulsex:v1.7:guestTrading',JSON.stringify(f.account));localStorage.setItem('pulsex:v1.7:guestStudio',JSON.stringify(f.studio));localStorage.setItem('pulsex:v1:guestProgress',JSON.stringify(research));}localStorage.setItem('pulsex:v1:clock',JSON.stringify({seed:f.seed,count:f.count,tick:f.tick,revision:1}));}},{f:fixture,research,fresh});
 const p=await ctx.newPage();p.setDefaultTimeout(45000);const id=k=>p.getByTestId(k),read=k=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),k),K='pulsex:v1.7.1:';
 const errors=[],network=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});p.on('request',r=>{if(r.url().startsWith('http')&&(r.url()!==origin||r.resourceType()!=='document'))network.push(r.url())});p.on('websocket',r=>network.push(r.url()));
 const started=Date.now();await p.goto(origin+'#charts/'+coin);await expect(id('trade-balance').first()).toBeVisible();
 let oldDenied=false,readyMs;
 if(!fresh){
  await id('trade-sell').click();await id('trade-fraction-100').click();await expect(id('trade-review')).toBeDisabled();await expect(id('trade-error')).toBeVisible();oldDenied=true;
  assert.deepEqual(await read('pulsex:v1.7:guestTrading'),fixture.account);doc=current;const reloadStarted=Date.now();await p.reload();await expect(id('trade-balance').first()).toBeVisible();readyMs=Date.now()-reloadStarted;
  assert.deepEqual(await read(K+'guestTrading'),fixture.account);assert.deepEqual(await read(K+'guestStudio'),fixture.studio);const pg=await read('pulsex:v1:guestProgress');assert.deepEqual(pg.replays,research.replays);assert.deepEqual(pg.notes,research.notes);console.log('old limit rejected; old bonus+positions+history+studio migrated');
 }else{
  readyMs=Date.now()-started;await expect(id('trade-balance').first()).toContainText('500');assert.equal((await read(K+'guestTrading'))?.revision??0,0);
  // A genuinely fresh controlled market, holding accumulated by actual UI buys only.
  let budget=Math.floor(fixture.rawOldInitialSelected.quoteReserve*.34*100)/100;
  for(let n=0;n<6;n++){
   const old=await read(K+'guestTrading'),rev=old?.revision??0;
   let accepted=false;
   for(let retry=0;retry<5&&!accepted;retry++){
    await id('trade-buy').click();await id('trade-amount').fill(String(budget));
    if(!await id('trade-review').isEnabled()){budget=Math.floor(budget*.68*100)/100;assert(budget>0.1);continue;}
    await id('trade-review').click();await expect(id('trade-confirm')).toBeEnabled();await id('trade-confirm').click();
    await expect.poll(async()=> (await read(K+'guestTrading'))?.revision===rev+1||await id('trade-error').isVisible()).toBe(true);
    accepted=(await read(K+'guestTrading'))?.revision===rev+1;
    if(!accepted){const msg=await id('trade-error').innerText();assert(/цена|цены|котиров|price|quote|лимит|объём|limit|size/i.test(msg),msg);}
   }
   assert(accepted);const a=await read(K+'guestTrading'),f=a.history[0],held=a.positions.find(x=>x.coinId===coin),postBase=f.amm.baseReserve/f.amm.flow.factor,postQuote=f.amm.quoteReserve*f.amm.flow.factor;
   if(held.quantity/postBase>1.3)break;budget=Math.floor(Math.min(postQuote*.34,a.cash*.50)*100)/100;assert(budget>0.1);
  }
  console.log('fresh funded position accumulated through real UI buys');
 }
 const before=await read(K+'guestTrading'),held=before.positions.find(p=>p.coinId===coin);assert(held&&held.quantity>0);
 // Dust cannot silently debit the wallet. A valid large sell remains permitted.
 await id('trade-sell').click();await id('trade-amount').fill('0.000001');await expect(id('trade-review')).toBeDisabled();await expect(id('trade-sell-lot-note')).toBeVisible();assert.deepEqual(await read(K+'guestTrading'),before);
 const rev=before.revision;let settled=false,preview;
 for(let retry=0;retry<6&&!settled;retry++){
  await id('trade-sell').click();await id('trade-fraction-100').click();await expect(id('trade-amount')).toHaveValue(String(held.quantity));await expect(id('trade-review')).toBeEnabled();await expect(id('trade-sell-impact-alert')).toBeVisible();
  preview={net:Number(await id('trade-net-proceeds').getAttribute('data-value')),gross:Number(await id('trade-gross').getAttribute('data-value')),fee:Number(await id('trade-fee').getAttribute('data-value')),slippage:Number(await id('trade-slippage').getAttribute('data-value'))};
  assert(preview.net>0&&preview.gross>preview.net&&preview.slippage>0);
  await id('trade-review').click();await expect(id('trade-confirm')).toBeVisible();assert.deepEqual(await read(K+'guestTrading'),before);
  await id('trade-confirm').scrollIntoViewIfNeeded();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.screenshot({path:out+'/full-sale-preview-'+viewport[0]+'.png',animations:'disabled'});
  await id('trade-confirm').click();await expect.poll(async()=> (await read(K+'guestTrading'))?.revision===rev+1||await id('trade-error').isVisible()).toBe(true);
  settled=(await read(K+'guestTrading'))?.revision===rev+1;
  if(!settled){const msg=await id('trade-error').innerText();assert(/цена|цены|котиров|price|quote/i.test(msg),msg);assert.deepEqual(await read(K+'guestTrading'),before);}
 }
 assert(settled);const after=await read(K+'guestTrading'),fill=after.history[0];await expect(id('trade-receipt')).toBeVisible();assert(fill.side==='sell'&&fill.amount===held.quantity&&fill.quantity===held.quantity&&fill.amm.flow.model==='crowd-4');
 const x=fill.amm.baseReserve,y=fill.amm.quoteReserve,q=fill.quantity,actual=y*q/(x+q),gross=Math.floor(actual*100+1e-8)/100,fee=Math.ceil(Math.round(gross*100)*20/10000)/100;
 assert(fill.referencePrice*q>y*.5&&fill.amm.flow.factor<2/3,'actual receipt must exceed the old cap');
 assert(Math.abs(fill.amm.flow.notional-actual)<1e-7&&fill.gross===gross&&fill.fee===fee&&fill.cashDelta===Math.round((gross-fee)*100)/100);assert(fill.cashDelta>0&&fill.gross<y&&fill.amm.flow.factor>0);
 assert.equal(after.history.length,before.history.length+1);assert.deepEqual(after.history.slice(1),before.history);assert.deepEqual(after.positions,before.positions.filter(x=>x.coinId!==coin));assert.deepEqual(after.guestGrant,before.guestGrant);assert.equal(after.cash,Math.round((before.cash+fill.cashDelta)*100)/100);
 await id('trade-receipt').scrollIntoViewIfNeeded();await p.screenshot({path:out+'/full-sale-receipt-'+viewport[0]+'.png',animations:'disabled'});
 await id('trade-sell').click();await id('trade-amount').fill(String(held.quantity));await expect(id('trade-review')).toBeDisabled();assert.deepEqual(await read(K+'guestTrading'),after);
 await p.reload();await expect(id('trade-balance').first()).toBeVisible();assert.deepEqual(await read(K+'guestTrading'),after);
 if(!fresh){assert.deepEqual(await read(K+'guestStudio'),fixture.studio);assert.deepEqual((await read('pulsex:v1:guestProgress')).replays,research.replays);}
 assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
 const result={sha:digest(current),previousSHA256:digest(previous),viewport,browser:b.version(),freshActualBuyHistory:fresh,priorVersionOldCapActuallyRejected:fresh?null:oldDenied,initialReadinessMs:readyMs,ownedActualQuantity:held.quantity,oldCapSIM:y*.5,actualMarkNotional:fill.referencePrice*q,actualOldCapMultiple:fill.referencePrice*q/(y*.5),actualPreQuoteReserve:y,actualAMMNotional:actual,actualGrossSIM:fill.gross,actualFeeSIM:fill.fee,actualNetSIM:fill.cashDelta,actualSlippagePct:fill.impactBps/100,actualRemainingQuoteReserve:y-actual,oneSaleReceipt:true,otherPositionAndOldHistoryPreserved:true,bonusPreserved:fresh?null:true,oldStudioAndReplayPreserved:fresh?null:true,oversellDenied:true,subCentNoPositiveSettlementRejected:true,fullPositionClosed:true,savedCash:after.cash,consoleErrors:errors.length,externalRequests:network.length};await writeFile(out+'/browser-'+viewport[0]+'.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await b.close();await new Promise(ok=>srv.close(ok))}
