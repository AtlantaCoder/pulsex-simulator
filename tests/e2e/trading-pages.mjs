// Run from the repository root after npm run build:offline.
// Optional PULSE_LEGACY_HTML points to the original v1 guest HTML for a real upgrade test.
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import { expect } from '@playwright/test';

const artifact=await readFile(process.env.PULSE_OFFLINE_HTML || 'dist-offline/PulseX-Offline.html');
const legacy=process.env.PULSE_LEGACY_HTML ? await readFile(process.env.PULSE_LEGACY_HTML) : null;
const folder=process.env.PULSE_QA_ARTIFACTS || 'test-results/trading-pages';
await mkdir(folder,{recursive:true});
let document=artifact;
const server=createServer((req,res)=>{
 if(req.url!=='/pulsex-simulator/'){res.writeHead(404).end();return;}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(document);
});
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
const origin='http://127.0.0.1:'+server.address().port+'/pulsex-simulator/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage']});
const result={browser:browser.version(),artifactSHA256:createHash('sha256').update(artifact).digest('hex'),legacyUpgrade:false,viewports:[]};
async function nav(page,route){await page.evaluate(r=>{location.hash=r},route);await expect(page).toHaveTitle(new RegExp(route.split('/')[0],'i'));await expect(page.locator('#px-content h1')).toBeVisible()}
const testid=(page,id)=>page.getByTestId('trade-'+id);
async function readLedger(page){return await page.evaluate(()=>JSON.parse(localStorage.getItem('pulsex:v1.7.1:guestTrading')||localStorage.getItem('pulsex:v1:guestTrading')||'null'))}
async function overflow(page){assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 && document.body.scrollWidth<=innerWidth+1 && !/\b(NaN|Infinity)\b/.test(document.body.innerText)), 'layout overflows or nonfinite numbers');}
async function execute(page,before){
 await testid(page,'review').click();await expect(testid(page,'confirm')).toBeVisible();
 assert.equal((await readLedger(page))?.revision||0,before,'preview must not debit');
 // Preview must disclose virtual costs/impact, never a blind confirmation.
 await expect(page.locator('body')).toContainText(/комисси|fee/i);
 await expect(page.locator('body')).toContainText(/проскальзыв|влияни|slippage|impact/i);
 await testid(page,'confirm').click();
 await expect.poll(async()=> (await readLedger(page))?.revision).toBe(before+1);
 await expect(testid(page,'receipt')).toBeVisible();
 return readLedger(page);
}
try {
 for(const [w,h] of [[390,844],[1366,768]]){
  document=legacy||artifact;
  const context=await browser.newContext({viewport:{width:w,height:h},locale:'ru-RU'});
  const page=await context.newPage();page.setDefaultTimeout(7500);
  const errors=[],extra=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.on('request',req=>{if(req.url().startsWith('http')&&(req.url()!==origin||req.resourceType()!=='document'))extra.push(req.resourceType()+':'+req.url())});
  page.on('websocket',ws=>extra.push('websocket:'+ws.url()));
  await page.goto(origin+'#pulse');
  await expect(page.locator('.pulse-card:visible').first()).toBeVisible();
  const card=page.locator('.pulse-card:visible').first();await card.locator('.card-star').click();
  await card.locator('.card-add').click();await card.locator('.card-identity').click();await expect(page.locator('#coin-note')).toBeVisible();
  const route=await page.evaluate(()=>location.hash.slice(1));assert(route.startsWith('charts/'));
  const note='Local research note from migration QA';await page.locator('#coin-note').fill(note);await page.locator('.cp-notes button').click();
  const v1=await page.evaluate(()=>JSON.parse(localStorage.getItem('pulsex:v1:guestProgress')));
  assert(v1.watchlist.length===1 && v1.portfolio.length===1 && Object.values(v1.notes).includes(note));
  document=artifact;await page.reload();await expect(page.locator('#coin-note')).toHaveValue(note);
  await expect(testid(page,'balance').first()).toContainText(/500/);
  assert.equal((await readLedger(page))?.cash??500,500);assert.equal((await readLedger(page))?.revision??0,0);
  for(const amount of ['0','501','-1']){
   await testid(page,'amount').fill(amount);
   // Clients may disable review immediately, or reject before showing a confirm.
   if(await testid(page,'review').isEnabled()){
     await testid(page,'review').click();
     if(await testid(page,'confirm').isVisible()){ assert(await testid(page,'confirm').isDisabled(),'invalid order must not be executable');}
   }
   assert.equal((await readLedger(page))?.revision??0,0);
  }
  await testid(page,'amount').fill('100');const buy=await execute(page,0);
  const b=buy.history[0];assert.equal(b.side,'buy');assert.equal(buy.cash,400);assert.equal(buy.positions.length,1);assert(b.fee>0 && b.price>=b.referencePrice && b.quantity>0);
  assert.equal(buy.positions[0].quantity,b.quantity);assert.equal(buy.history.length,1);
  await page.reload();await expect(page.locator('#coin-note')).toHaveValue(note);
  assert.deepEqual(await readLedger(page),buy,'refresh must keep ledger, not regrant 500');
  await testid(page,'sell').click();await testid(page,'fraction-50').click();const sell=await execute(page,1);
  assert.equal(sell.history[0].side,'sell');assert(sell.history[0].price<=sell.history[0].referencePrice);
  assert(sell.positions.length===1 && sell.positions[0].quantity<buy.positions[0].quantity && sell.positions[0].quantity>0);
  assert(sell.cash>buy.cash && sell.fees>buy.fees);
  await nav(page,'portfolio');await expect(testid(page,'wallet')).toBeVisible();await expect(testid(page,'history')).toContainText(b.ticker);await expect(testid(page,'holdings')).toContainText(b.ticker);
  await expect(testid(page,'equity')).toBeVisible();await overflow(page);
  await testid(page,'wallet').scrollIntoViewIfNeeded();await page.screenshot({path:folder+'/portfolio-'+w+'.png',animations:'disabled'});
  await nav(page,'settings');await page.locator('.px-setting select').first().selectOption('en');await expect(page.locator('html')).toHaveAttribute('lang','en');
  await nav(page,route);await expect(testid(page,'buy')).toContainText(/buy/i);await expect(testid(page,'sell')).toContainText(/sell/i);
  await testid(page,'sell').click();await testid(page,'fraction-100').click();
  await testid(page,'review').click();await expect(testid(page,'confirm')).toBeVisible();await overflow(page);
  await testid(page,'confirm').scrollIntoViewIfNeeded();await page.screenshot({path:folder+'/ticket-'+w+'.png',animations:'disabled'});await testid(page,'confirm').click();await expect.poll(async()=> (await readLedger(page))?.revision).toBe(3);
  const final=await readLedger(page);assert.equal(final.positions.length,0);assert.equal(final.history.length,3);assert.equal(new Set(final.history.map(x=>x.id)).size,3);
  assert.equal(Math.round((500+final.history.reduce((v,f)=>v+f.cashDelta,0))*100),Math.round(final.cash*100));assert.equal(Math.round((final.cash-500)*100),Math.round(final.realized*100));
  await page.reload();await expect(testid(page,'balance').first()).toBeVisible();assert.deepEqual(await readLedger(page),final);
  const pg=await page.evaluate(()=>JSON.parse(localStorage.getItem('pulsex:v1:guestProgress')));assert.deepEqual(pg.watchlist,v1.watchlist);assert.deepEqual(pg.portfolio,v1.portfolio);assert.deepEqual(pg.notes,v1.notes);
  for(const r of ['pulse','discover','trending','charts','watchlist','portfolio','news','replay','investigations','achievements','profile','settings']){await nav(page,r);await overflow(page);}
  assert.deepEqual(errors,[]);assert.deepEqual(extra,[]);if(legacy)result.legacyUpgrade=true;
  result.viewports.push({viewport:[w,h],freshCash:500,cashAfterBuying100:buy.cash,finalCash:final.cash,trades:final.history.length,finalPositionCount:0,feeTotal:final.fees,finalRealized:final.realized,additionalHTTPorWebSocket:extra.length,consoleOrPageErrors:errors.length,routes:12});
  await context.close();
 }
 // Two tabs preview the same balance before either settles; only one $400 fill can win.
 const concurrent=await browser.newContext({viewport:{width:1366,height:768}});
 try {
  const tabs=await Promise.all([concurrent.newPage(),concurrent.newPage()]);
  await Promise.all(tabs.map(async p=>{await p.goto(origin+'#charts');await testid(p,'amount').fill('400');await testid(p,'review').click();await expect(testid(p,'confirm')).toBeVisible()}));
  await Promise.all(tabs.map(p=>testid(p,'confirm').click({timeout:2000}).catch(()=>{})));
  await expect.poll(async()=> (await readLedger(tabs[0]))?.revision).toBe(1);
  await Promise.all(tabs.map(p=>p.reload()));await Promise.all(tabs.map(p=>expect(testid(p,'balance').first()).toBeVisible()));
  const [a,b]=await Promise.all(tabs.map(readLedger));assert.deepEqual(a,b);assert.equal(a.revision,1);assert.equal(a.history.length,1);assert.equal(a.cash,100);
  result.twoTabConflict={simultaneousIntents:2,acceptedFills:1,remainingCash:a.cash};
 } finally {await concurrent.close()}
 console.log(JSON.stringify(result,null,2));await writeFile(folder+'/results.json',JSON.stringify(result,null,2)+'\n');
} finally {await browser.close();await new Promise(ok=>server.close(ok));}
