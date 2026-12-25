// Genuine timed local-browser check of the built game-only Pages edition.
// Run with CHROMIUM_PATH=/path/to/chromium PULSE_OFFLINE_HTML=/path/to/frozen.html.
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {chromium} from 'playwright';
import {expect} from '@playwright/test';

const artifact=await readFile(process.env.PULSE_OFFLINE_HTML||'dist-offline/PulseX-Offline.html');
const output=process.env.PULSE_QA_ARTIFACTS||'test-results/crowd-live';
await mkdir(output,{recursive:true});
const server=createServer((req,res)=>{
 if(req.url!=='/pulsex-simulator/'){res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(artifact);
});
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
const origin='http://127.0.0.1:'+server.address().port+'/pulsex-simulator/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage']});
const report={browser:browser.version(),artifactSHA256:createHash('sha256').update(artifact).digest('hex'),viewports:[]};
const id=(p,k)=>p.getByTestId(k);
const readLedger=(p)=>p.evaluate(()=>JSON.parse(localStorage.getItem('pulsex:v1.4.1:guestTrading')||'null'));
async function trade(p,side,amount){
 const initial=await readLedger(p),rev=initial?.revision??0;
 for(let retry=0;retry<6;retry++){
  await id(p,'trade-'+side).click();await id(p,'trade-amount').fill(amount);
  await id(p,'trade-review').click();await expect(id(p,'trade-confirm')).toBeVisible();
  assert.equal((await readLedger(p))?.revision??0,rev);
  await id(p,'trade-confirm').click();
  await expect.poll(async()=> (await readLedger(p))?.revision===rev+1||await id(p,'trade-error').isVisible(),{timeout:8000}).toBe(true);
  const a=await readLedger(p);
  if(a?.revision===rev+1){await expect(id(p,'trade-receipt')).toBeVisible();return a}
  assert.equal(a?.revision??0,rev);
  const error=await id(p,'trade-error').innerText();if(!/цен|price|quote|котир/i.test(error))throw Error('Non-price order failure: '+error);
 }
 throw Error('Order did not settle after six fresh protected quotes');
}
async function overflow(p){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.body.scrollWidth<=innerWidth+1&&!/\b(NaN|Infinity)\b/.test(document.body.innerText)));}
async function run(w,h){
 const context=await browser.newContext({viewport:{width:w,height:h},locale:'ru-RU'}),page=await context.newPage();page.setDefaultTimeout(16000);
 const errors=[],extra=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.on('request',req=>{if(req.url().startsWith('http')&&(req.url()!==origin||req.resourceType()!=='document'))extra.push(req.resourceType()+':'+req.url())});page.on('websocket',ws=>extra.push('websocket:'+ws.url()));
 try{
  await page.goto(origin+'#charts');await expect(page.locator('.px-chart-canvas canvas').first()).toBeVisible();await page.getByRole('tab',{name:/Активность|Activity/}).click();
  await expect(id(page,'market-tape')).toBeVisible();await expect(id(page,'trade-balance').first()).toContainText('500');
  const coin=await page.locator('.cp-project h1').innerText(),route=await page.evaluate(()=>location.hash.slice(1));assert(route.startsWith('charts/'));
  const chart=page.locator('.px-chart');await chart.getByRole('button',{name:'1S',exact:true}).click();
  // Read actual DOM-rendered fills during elapsed real time, not accelerated debug clock.
  // Initial historical rows are excluded from the observed-new count.
  const metrics=await page.evaluate(async()=>{
   const beforeCanvas=document.querySelector('.px-chart-canvas canvas'),first=new Set(),newRows=new Map(),marks=new Set(),heads=new Set(),counters=new Set(),times=[],intervals=[];let remounts=0,last=0,counterConsistent=true;
   let raf=0;const updateFrame=(now)=>{if(last)intervals.push(now-last);last=now;raf=requestAnimationFrame(updateFrame)};raf=requestAnimationFrame(updateFrame);
   function read(){
    const table=document.querySelector('[data-testid="market-tape"]');
    const rows=[...(table?.querySelectorAll('tr[data-fill-id][data-trade-source="npc"]')??[])].map(r=>({id:r.getAttribute('data-fill-id'),side:r.getAttribute('data-trade-side'),actor:r.getAttribute('data-actor-id')||r.getAttribute('data-npc-id')||r.querySelector('td:nth-child(2) small')?.textContent?.trim()||'unknown',time:Number(r.getAttribute('data-time')),price:Number(r.getAttribute('data-price')),quantity:Number(r.getAttribute('data-quantity')),notional:Number(r.getAttribute('data-notional'))}));
    return rows;
   }
   for(const r of read())first.add(r.id);
   const started=performance.now();while(performance.now()-started<35000){
    const rows=read();for(const r of rows)if(!first.has(r.id))newRows.set(r.id,r);
    if(rows.length)heads.add(rows[0].id);marks.add(document.querySelector('[data-testid="chart-mark"]')?.getAttribute('data-mark')||'');
    const activity=document.querySelector('[data-testid="market-activity"]');if(activity){const b=Number(activity.getAttribute('data-buys')),s=Number(activity.getAttribute('data-sells')),n=Number(activity.getAttribute('data-swaps')),v=Number(activity.getAttribute('data-volume'));counters.add(b+':'+s);counterConsistent&&=Number.isInteger(b)&&Number.isInteger(s)&&n===b+s&&n>=0&&Number.isFinite(v)&&v>=0;}else counterConsistent=false;
    times.push({at:Math.round(performance.now()-started),rows:rows.length,head:rows[0]?.id});if(document.querySelector('.px-chart-canvas canvas')!==beforeCanvas)remounts++;
    await new Promise(resolve=>setTimeout(resolve,450));
   }
   cancelAnimationFrame(raf);intervals.sort((a,b)=>a-b);
   const tape=[...newRows.values()],actors=[...new Set(tape.map(r=>r.actor))];
   return{elapsedMs:Math.round(performance.now()-started),observations:times.length,headChanges:heads.size,newUniqueRows:tape.length,buys:tape.filter(r=>r.side==='buy').length,sells:tape.filter(r=>r.side==='sell').length,uniqueActors:actors.length,actorsBothSides:actors.filter(a=>new Set(tape.filter(r=>r.actor===a).map(r=>r.side)).size===2).length,activeTapeSeconds:new Set(tape.map(r=>r.time)).size,uniqueDisplayedMarks:marks.size,canvasRemounts:remounts,counterConsistent,distinctLiveCounterStates:counters.size,frameSamples:intervals.length,p50FrameMs:intervals[Math.floor(intervals.length*.5)],p95FrameMs:intervals[Math.floor(intervals.length*.95)],maxFrameMs:intervals.at(-1),firstRows:first.size,sameCanvas:document.querySelector('.px-chart-canvas canvas')===beforeCanvas,positiveValues:tape.every(r=>Number.isFinite(r.price+r.notional+r.quantity)&&r.price>0&&r.notional>0&&r.quantity>0)};
  });
  assert(metrics.elapsedMs>=35000);assert(metrics.buys>0&&metrics.sells>0&&metrics.headChanges>5&&metrics.newUniqueRows>=35&&metrics.positiveValues);
  assert(metrics.uniqueActors>9,'must show more than nine static archetype labels');assert(metrics.actorsBothSides>0);
  assert(metrics.canvasRemounts===0&&metrics.sameCanvas);assert(metrics.counterConsistent&&metrics.distinctLiveCounterStates>2);
  await overflow(page);await expect(page.locator('.cp-project h1')).toHaveText(coin);
  await chart.scrollIntoViewIfNeeded();await chart.screenshot({path:output+'/live-chart-'+w+'.png',animations:'disabled'});
  // The actual trader profile has finite nonnegative cash/owned position and
  // a stable actor ID, not randomly changing labels on the rows.
  await id(page,'open-bot-roster').click();const roster=id(page,'bot-roster');await expect(roster).toBeVisible();
  const actorRows=roster.locator('button[data-bot-id]');assert(await actorRows.count()>9);
  const knownActor=await actorRows.first().getAttribute('data-bot-id');await actorRows.first().click();
  const profile=id(page,'bot-profile');await expect(profile).toHaveAttribute('data-bot-id',knownActor);
  const actorStats=await profile.evaluate(el=>({cash:Number(el.getAttribute('data-cash')),tokens:Number(el.getAttribute('data-token-holdings')),buys:Number(el.getAttribute('data-buys')),sells:Number(el.getAttribute('data-sells')),state:el.getAttribute('data-bot-state')}));
  assert(Number.isFinite(actorStats.cash+actorStats.tokens+actorStats.buys+actorStats.sells)&&actorStats.cash>=0&&actorStats.tokens>=0&&actorStats.buys+actorStats.sells>0);
  await profile.scrollIntoViewIfNeeded();await profile.screenshot({path:output+'/bot-profile-'+w+'.png',animations:'disabled'});
  await page.getByRole('tab',{name:/Активность|Activity/}).click();
  // Invalid budget must not debit the guest. The transaction preview is not a trade.
  for(const amount of ['0','-1','501']){
   await id(page,'trade-buy').click();await id(page,'trade-amount').fill(amount);
   if(await id(page,'trade-review').isEnabled()){
    await id(page,'trade-review').click();if(await id(page,'trade-confirm').isVisible())assert(await id(page,'trade-confirm').isDisabled());
   }
   assert.equal((await readLedger(page))?.revision??0,0);
  }
  await id(page,'trade-buy').click();await id(page,'trade-amount').fill('10');
  if(!(await id(page,'trade-review').isEnabled())){await page.evaluate(()=>location.hash='charts');await expect(id(page,'trade-review')).toBeEnabled();}
  const a=await trade(page,'buy','10');assert.equal(a.cash,490);assert.equal(a.revision,1);assert(a.positions.length===1&&a.history[0].amm.flow.factor>1);
  const activeRoute=await page.evaluate(()=>location.hash.slice(1));
  await page.getByRole('tab',{name:/Активность|Activity/}).click();await expect.poll(async()=>Number(await chart.getAttribute('data-player-markers'))).toBeGreaterThan(0);
  await page.reload();await expect(id(page,'trade-balance').first()).toBeVisible();assert.deepEqual(await readLedger(page),a);
  assert.equal(await page.evaluate(()=>location.hash.slice(1)),activeRoute);
  const sold=await trade(page,'sell',String(Math.floor(a.positions[0].quantity*500000)/1e6));
  assert.equal(sold.revision,2);assert(sold.cash>a.cash&&sold.history[0].amm.flow.factor<1&&sold.positions[0].quantity<a.positions[0].quantity);
  await page.getByRole('tab',{name:/Активность|Activity/}).click();await expect.poll(async()=>Number(await chart.getAttribute('data-player-markers'))).toBeGreaterThan(0);
  await id(page,'market-tape').scrollIntoViewIfNeeded();await page.screenshot({path:output+'/live-tape-'+w+'.png',animations:'disabled'});
  await page.reload();await expect(id(page,'trade-balance').first()).toBeVisible();assert.deepEqual(await readLedger(page),sold);await overflow(page);
  assert.deepEqual(errors,[]);assert.deepEqual(extra,[]);
  return{viewport:[w,h],coin,metrics,actorStats,startingCash:500,cashAfterBuy:a.cash,cashAfterSell:sold.cash,revision:sold.revision,tradeFlowFactors:[a.history[0].amm.flow.factor,sold.history[0].amm.flow.factor],invalidBudgetsNoDebit:true,persistentAfterReload:true,consoleErrors:errors.length,additionalNetwork:extra.length};
 }finally{await context.close()}
}
try{
 report.viewports=await Promise.all([[390,844],[1366,768]].map(([w,h])=>run(w,h)));
 console.log(JSON.stringify(report,null,2));await writeFile(output+'/results.json',JSON.stringify(report,null,2)+'\n');
}finally{await browser.close();await new Promise(ok=>server.close(ok));}
