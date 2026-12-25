// Independent guest market upgrade and live chart regression against built Pages HTML.
// PULSE_LEGACY_HTML points to genuine v1.1 export, not mocked v1.1 state.
// Run after npm run build:offline with CHROMIUM_PATH=/path/to/chromium.
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {expect} from '@playwright/test';
const current=await readFile(process.env.PULSE_OFFLINE_HTML||'dist-offline/PulseX-Offline.html');
const legacy=process.env.PULSE_LEGACY_HTML?await readFile(process.env.PULSE_LEGACY_HTML):null;
const output=process.env.PULSE_QA_ARTIFACTS||'test-results/market-realism';
await mkdir(output,{recursive:true});
let document=legacy||current;
const server=createServer((req,res)=>{
 if(req.url!=='/pulsex-simulator/'){res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(document);
});
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
const origin='http://127.0.0.1:'+server.address().port+'/pulsex-simulator/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage']});
const report={browser:browser.version(),artifactSHA256:createHash('sha256').update(current).digest('hex'),legacySHA256:legacy&&createHash('sha256').update(legacy).digest('hex'),viewports:[]};
const id=(page,name)=>page.getByTestId(name);
const ledger=(page)=>page.evaluate(()=>JSON.parse(localStorage.getItem('pulsex:v1.4.1:guestTrading')||localStorage.getItem('pulsex:v1:guestTrading')||'null'));
const legacyLedger=(page)=>page.evaluate(()=>JSON.parse(localStorage.getItem('pulsex:v1:guestTrading')||'null'));
const progress=(page)=>page.evaluate(()=>JSON.parse(localStorage.getItem('pulsex:v1:guestProgress')||'null'));
async function route(page,name){await page.evaluate(hash=>location.hash=hash,name);await expect(page).toHaveTitle(new RegExp(name.split('/')[0],'i'));await expect(page.locator('#px-content h1')).toBeVisible()}
async function overflow(page){assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.body.scrollWidth<=innerWidth+1&&!/\b(NaN|Infinity)\b/.test(document.body.innerText)),'horizontal overflow/nonfinite labels')}
async function order(page,side,amount,read=ledger){
 const initial=await read(page),rev=initial?.revision??0;
 for(let retry=0;retry<6;retry++){
  await id(page,'trade-'+side).click();await id(page,'trade-amount').fill(amount);
  await id(page,'trade-review').click();await expect(id(page,'trade-confirm')).toBeVisible();
  assert.equal((await read(page))?.revision??0,rev,'preview changed balance');
  await id(page,'trade-confirm').click();
  await expect.poll(async()=> (await read(page))?.revision===rev+1 || await id(page,'trade-error').isVisible(),{timeout:8000}).toBe(true);
  const a=await read(page);
  if(a?.revision===rev+1){await expect(id(page,'trade-receipt')).toBeVisible();return a}
  assert.equal(a?.revision??0,rev);const err=await id(page,'trade-error').innerText();
  if(!/цен|price|quot|котир/i.test(err))throw Error('Non-price order failure: '+err);
 }
 throw Error('A protected order could not be filled after six fresh quotes');
}
try{
 // Bare Charts now opens/pins a live liquid listing instead of a thin default.
 // A new guest can immediately complete a protected order with real pool impact.
 document=current;
 const freshContext=await browser.newContext({viewport:{width:390,height:844},locale:'ru-RU'});
 try {
  const page=await freshContext.newPage();page.setDefaultTimeout(10000);await page.goto(origin+'#charts');
  const chart=page.locator('.px-chart');await expect(chart.locator('canvas').first()).toBeVisible();
  await expect(chart.getByRole('button',{name:'Логарифмическая шкала',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(id(page,'trade-balance').first()).toContainText('500');
  const name=await page.locator('.cp-project h1').innerText();await page.waitForTimeout(2100);await expect(page.locator('.cp-project h1')).toHaveText(name);
  const a=await order(page,'buy','10');assert.equal(a.cash,490);assert.equal(a.revision,1);assert(a.history[0].amm?.quoteReserve>=1000);
  await page.getByRole('tab',{name:/Активность|Activity/}).click();await expect.poll(async()=>Number(await chart.getAttribute('data-player-markers'))).toBeGreaterThan(0);
  await chart.scrollIntoViewIfNeeded();await chart.screenshot({path:output+'/default-chart-390.png',animations:'disabled'});
  report.defaultChart={name,LOG:true,stableAcrossTicks:true,cash:490,quoteReserve:a.history[0].amm.quoteReserve};
 }finally{await freshContext.close()}
 for(const [w,h] of [[390,844],[1366,768]]){
  document=legacy||current;
  const context=await browser.newContext({viewport:{width:w,height:h},locale:'ru-RU'}),page=await context.newPage();
  page.setDefaultTimeout(12000);
  const errors=[],extra=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.on('request',req=>{if(req.url().startsWith('http')&&(req.url()!==origin||req.resourceType()!=='document'))extra.push(req.resourceType()+':'+req.url())});
  page.on('websocket',ws=>extra.push('websocket:'+ws.url()));
  await page.goto(origin+'#charts');await expect(page.locator('#coin-note')).toBeVisible();
  await page.getByRole('button',{name:'В избранное',exact:true}).click();await page.getByRole('button',{name:'В портфель наблюдения',exact:true}).click();
  await page.locator('#coin-note').fill('Prior release upgrade QA, keep my observations');await page.locator('.cp-notes button').click();
  const note=await progress(page);let old=null;
  let staleTab=null;
  if(legacy){old=await order(page,'buy','50',legacyLedger);assert.equal(old.cash,450);assert.equal(old.revision,1);if(w===390){staleTab=await context.newPage();await staleTab.goto(origin+'#charts');await expect(staleTab.getByTestId('trade-balance').first()).toContainText('450');}}
  document=current;await page.reload();await expect(page.locator('#coin-note')).toHaveValue('Prior release upgrade QA, keep my observations');
  await expect(id(page,'trade-balance').first()).toContainText(legacy?/450/:/500/);
  const restored=await ledger(page);assert(await page.evaluate(()=>localStorage.getItem('pulsex:v1.4.1:guestTrading')!==null),'current wallet must be migrated to new version key');
  if(old){assert.equal(restored.cash,old.cash);assert.equal(restored.revision,old.revision);assert.deepEqual(restored.positions,old.positions);assert.deepEqual(restored.history,old.history)}
  const pg=await progress(page);assert.deepEqual(pg.notes,note.notes);assert.deepEqual(pg.portfolio,note.portfolio);assert.deepEqual(pg.watchlist,note.watchlist);
  // Pick a current listing by the existing discovery journey, not by inserting fabricated order state.
  await route(page,'charts');const chart=page.locator('.px-chart');await expect(chart.locator('canvas').first()).toBeVisible();
  for(const tf of ['1S','5S','15S','30S','1M','5M','15M','1H','4H','1D']){const button=chart.getByRole('button',{name:tf,exact:true});await button.click();await expect(button).toHaveAttribute('aria-pressed','true');await expect(id(page,'chart-ohlcv')).toBeVisible();}
  await chart.getByRole('button',{name:'1S',exact:true}).click();
  const priceMark=Number(await id(page,'chart-mark').getAttribute('data-mark'));assert(priceMark>0);await chart.getByRole('button',{name:'Капитализация',exact:true}).click();await expect(chart).toHaveAttribute('data-metric','marketCap');await expect(chart.getByRole('button',{name:'Капитализация',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(id(page,'chart-mark')).toBeVisible();assert(Number(await id(page,'chart-mark').getAttribute('data-mark'))>priceMark*1000);
  await chart.getByRole('button',{name:'Цена',exact:true}).click();
  await page.evaluate(()=>{window.__pxCanvasBefore=document.querySelector('.px-chart-canvas canvas');window.__pxCanvasChanges=0;const mount=document.querySelector('.px-chart-canvas');window.__pxObserver=new MutationObserver(()=>{if(document.querySelector('.px-chart-canvas canvas')!==window.__pxCanvasBefore)window.__pxCanvasChanges++});window.__pxObserver.observe(mount,{childList:true,subtree:true})});
  const metrics=await page.evaluate(async()=>{const intervals=[];let last=0;await new Promise(resolve=>{const frame=(now)=>{if(last)intervals.push(now-last);last=now;if(intervals.length>=180)resolve();else requestAnimationFrame(frame)};requestAnimationFrame(frame)});intervals.sort((a,b)=>a-b);window.__pxObserver.disconnect();return{samples:intervals.length,p50Ms:intervals[90],p95Ms:intervals[171],maxMs:intervals.at(-1),canvasRemounts:window.__pxCanvasChanges,sameCanvas:window.__pxCanvasBefore===document.querySelector('.px-chart-canvas canvas')};});
  assert.equal(metrics.canvasRemounts,0);assert(metrics.sameCanvas);
  const before=restored?.cash??500,filled=await order(page,'buy','50');assert.equal(filled.cash,before-50);assert.equal(filled.revision,(restored?.revision??0)+1);
  const fill=filled.history[0];assert(fill.amm&&fill.amm.flow&&fill.amm.flow.factor>1,'new fill must change personal virtual pool');
  assert(fill.amm.flow.quantity>0&&fill.amm.flow.notional>0&&fill.amm.flow.side==='buy');
  await page.getByRole('tab',{name:/Активность|Activity/}).click();
  await expect(id(page,'market-tape')).toBeVisible();const player=page.locator('[data-trade-source="player"][data-fill-id="'+'player:'+fill.amm.flow.id+'"]');await expect(player).toBeVisible();
  for(const [field,value] of [['data-price',fill.price],['data-quantity',fill.quantity],['data-notional',fill.amm.flow.notional]]) assert(Math.abs(Number(await player.getAttribute(field))-value)<=Math.max(1e-8,Math.abs(value)*1e-8));
  await expect.poll(async()=>Number(await chart.getAttribute('data-player-markers'))).toBeGreaterThan(0);
  const activeRoute=await page.evaluate(()=>location.hash.slice(1));assert(activeRoute.startsWith('charts'));
  await page.screenshot({path:output+'/price-'+w+'.png',animations:'disabled'});
  await page.reload();await expect(id(page,'trade-balance').first()).toBeVisible();assert.deepEqual(await ledger(page),filled);
  await page.getByRole('tab',{name:/Активность|Activity/}).click();await expect(page.locator('[data-trade-source="player"][data-trade-side="buy"]').first()).toBeVisible();
  const sellQty=Math.floor(fill.quantity*250000)/1e6,sold=await order(page,'sell',String(sellQty));
  assert.equal(sold.revision,filled.revision+1);assert(sold.cash>filled.cash);
  const sell=sold.history[0];assert(sell.side==='sell'&&sell.amm?.flow.factor<1);if(old){assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('pulsex:v1:guestTrading'))),old,'legacy snapshot preserved unchanged');}
  assert(Math.abs(sold.positions.find(p=>p.coinId===fill.coinId).quantity-(filled.positions.find(p=>p.coinId===fill.coinId).quantity-sellQty))<1e-8);
  await page.getByRole('tab',{name:/Активность|Activity/}).click();
  await expect(page.locator('[data-trade-source="player"][data-fill-id="player:'+sell.amm.flow.id+'"]')).toBeVisible();
  await expect.poll(async()=>Number(await chart.getAttribute('data-player-markers'))).toBeGreaterThan(0);
  await chart.scrollIntoViewIfNeeded();await chart.screenshot({path:output+'/chart-price-'+w+'.png',animations:'disabled'});
  await route(page,'portfolio');await expect(id(page,'trade-equity')).toBeVisible();await expect(id(page,'trade-holdings')).toContainText(fill.ticker);
  await overflow(page);
  await route(page,activeRoute);await chart.getByRole('button',{name:'Капитализация',exact:true}).click();await chart.scrollIntoViewIfNeeded();await chart.screenshot({path:output+'/chart-cap-'+w+'.png',animations:'disabled'});await page.screenshot({path:output+'/cap-'+w+'.png',animations:'disabled'});
  await expect(chart.getByRole('button',{name:'Капитализация',exact:true})).toHaveAttribute('aria-pressed','true');
  for(const r of ['pulse','discover','trending','charts','watchlist','portfolio','news','replay','investigations','achievements','profile','settings']){await route(page,r);await overflow(page);}
  if(staleTab){
   // A real v1.2 document remained running on the same origin throughout
   // migration. Its later old-format trade changes only the legacy ledger.
   await staleTab.bringToFront();const laterOld=await order(staleTab,'buy','5',legacyLedger);
   assert.equal(laterOld.revision,old.revision+1);assert.equal(laterOld.cash,445);
   await page.bringToFront();assert.deepEqual(await ledger(page),sold);await page.reload();await expect(id(page,'trade-balance').first()).toBeVisible();assert.deepEqual(await ledger(page),sold);
   await staleTab.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(extra,[]);
  report.viewports.push({viewport:[w,h],legacyCash:old?.cash??null,oldPositionAndHistoryPreserved:!!old,afterNewBuyCash:filled.cash,revision:filled.revision,afterSellCash:sold.cash,sellRevision:sold.revision,staleLegacyTabWriteIsolated:!!staleTab,playerSellFlowFactor:sell.amm.flow.factor,playerFlowFactor:fill.amm.flow.factor,chartFrameIntervals:metrics,allTimeframes:true,capPriceToggle:true,persistentPlayerTape:true,routes:12,network:extra.length,consoleErrors:errors.length});
  await context.close();
 }
 console.log(JSON.stringify(report,null,2));await writeFile(output+'/results.json',JSON.stringify(report,null,2)+'\n');
}finally{await browser.close();await new Promise(ok=>server.close(ok));}
