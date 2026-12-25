// Exercise publication, simulated orders, old-to-new migration, isolation and real graphics.
// PULSE_PREVIOUS_HTML must be the actual v1.3 artifact; use it on the SAME local origin.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium,expect} from '@playwright/test';
const current=await readFile(process.env.PULSE_OFFLINE_HTML||'dist-offline/PulseX-Offline.html');
const legacy=await readFile(process.env.PULSE_PREVIOUS_HTML);
const digest=b=>createHash('sha256').update(b).digest('hex');
assert.equal(digest(legacy),'392f855fc5adc594228f0c155648a6d1fcb7807108d9c9f65a20e34f516ddf64','expected the published v1.3 bytes');
const output=process.env.PULSE_QA_ARTIFACTS||'test-results/studio';await mkdir(output,{recursive:true});
let doc=legacy;const base='/pulsex-simulator/';
const srv=createServer((req,res)=>{if(req.url!==base){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(doc)});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+srv.address().port+base;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage']});
const report={browser:browser.version(),artifactSHA256:digest(current),previousSHA256:digest(legacy),viewports:[]};
const id=(p,k)=>p.getByTestId(k),currentLedger='pulsex:v1.4.2:guestTrading',oldLedger='pulsex:v1.3:guestTrading',studio='pulsex:v1.4.2:guestStudio';
const read=(p,k)=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)||'null'),k);
const nav=(p,r)=>p.evaluate(k=>{location.hash=k},r);
async function order(p,key,action,amount){
 const initial=await read(p,key),before=initial?.revision??0;
 for(let i=0;i<6;i++){
  await id(p,'trade-'+action).click();await id(p,'trade-amount').fill(amount);await id(p,'trade-review').click();await expect(id(p,'trade-confirm')).toBeEnabled();await id(p,'trade-confirm').click();
  await expect.poll(async()=> (await read(p,key))?.revision===before+1||await id(p,'trade-error').isVisible()).toBe(true);
  const a=await read(p,key);if(a?.revision===before+1){await expect(id(p,'trade-receipt')).toBeVisible();return a}
  const msg=await id(p,'trade-error').innerText();assert(/цена|цены|котиров|price|quote/i.test(msg),msg);
 }
 throw Error('Six requotes failed');
}
async function overflow(p){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.body.scrollWidth<=innerWidth+1&&!/\b(NaN|Infinity)\b/.test(document.body.innerText)));}
async function seedToken(p,name,ticker,description){
 await id(p,'studio-token-name').fill(name);await id(p,'studio-token-ticker').fill(ticker);await id(p,'studio-token-theme').selectOption('space');
 await id(p,'studio-token-description').fill(description);await id(p,'studio-token-create').click();
}
try{
 for(const [w,h] of [[390,844],[1366,768]]){
  doc=legacy;const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:w<500,hasTouch:w<500,locale:'ru-RU'});const p=await ctx.newPage();p.setDefaultTimeout(16000);
  const errors=[],net=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('request',r=>{if(r.url().startsWith('http')&&(r.url()!==origin||r.resourceType()!=='document'))net.push(r.url())});p.on('websocket',r=>net.push(r.url()));
  await p.goto(origin+'#charts');await expect(id(p,'trade-balance').first()).toContainText('500');const previous=await order(p,oldLedger,'buy','10');assert.equal(previous.cash,490);
  await p.locator('#coin-note').fill('Private field notes: preserve through upgrade');await p.locator('.cp-notes button').click();
  const oldProgress=await read(p,'pulsex:v1:guestProgress');
  const stale=await ctx.newPage();await stale.goto(origin+'#charts');await expect(id(stale,'trade-balance').first()).toContainText('490');
  doc=current;await p.reload();await expect(id(p,'trade-balance').first()).toContainText('490');await expect(p.locator('#coin-note')).toHaveValue('Private field notes: preserve through upgrade');
  assert.deepEqual(await read(p,currentLedger),previous);await nav(p,'studio');await expect(id(p,'studio-token-name')).toBeVisible();await overflow(p);
  await seedToken(p,'<em>Sample</em>','ORBIT','Benign markup input must be rejected.');await expect(p.locator('.st-feedback[role=alert]').first()).toBeVisible();
  assert.equal((await read(p,studio))?.coins.length??0,0);assert.equal(await p.locator('.st-record em').count(),0);
  await seedToken(p,'Бумажная луна','MOONQA','Ночная почта для вымышленных лунных сов.');
  await expect(id(p,'studio-open-coin')).toBeVisible();const first=await read(p,studio);assert.equal(first.coins.length,1);const c=first.coins[0];assert.equal(c.ticker,'MOONQA');assert.deepEqual(await read(p,currentLedger),previous);
  await seedToken(p,'Повторный выпуск','MOONQA','Тот же тикер не создаёт второй выпуск.');assert.equal((await read(p,studio)).coins.length,1);
  await nav(p,'discover');await expect(p.locator('.asset-name').first()).toBeVisible();await nav(p,'studio');await expect(id(p,'studio-open-coin')).toBeVisible();await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:output+'/studio-'+w+'.png',animations:'disabled'});
  await id(p,'studio-open-coin').click();await expect(p.locator('.cp-project h1')).toContainText('MOONQA');await expect(p.locator('.px-chart-canvas canvas').first()).toBeVisible();
  const afterBuy=await order(p,currentLedger,'buy','5');assert.equal(afterBuy.cash,485);assert.equal(afterBuy.history[0].coinId,c.id);assert.equal(afterBuy.history[0].amm.flow.model,'crowd-2');assert.deepEqual(afterBuy.history[1],previous.history[0]);
  const pos=afterBuy.positions.find(v=>v.coinId===c.id);assert(pos&&pos.quantity>0);
  const sold=await order(p,currentLedger,'sell',String(Math.floor(pos.quantity*500000)/1e6));
  assert.equal(sold.revision,3);assert.equal(sold.history[0].side,'sell');assert.equal(sold.history[0].coinId,c.id);assert(sold.cash>afterBuy.cash&&sold.cash>=0);
  await p.getByRole('tab',{name:/Активность|Activity/}).click();await expect(id(p,'market-tape')).toBeVisible();
  await id(p,'open-bot-roster').click();const roster=id(p,'bot-roster');await expect(roster).toBeVisible();
  const rows=roster.locator('button[data-bot-id]');const total=Number(await roster.getAttribute('data-total'))||await rows.count();assert(total>=64);
  const rosterDOM=await rows.count(), sampledRows=new Set();for(let i=0;i<5;i++){for(const key of await rows.evaluateAll(rr=>rr.map(x=>x.getAttribute('data-bot-id'))))sampledRows.add(key);const next=roster.getByRole('button',{name:/Далее|Next/});if(!await next.count()||!await next.isEnabled())break;await next.click();}
  // Real-time ordering may change between pages. Every page must render actor identities.
  assert(sampledRows.size>=Math.min(64,total));await rows.first().click();
  const profile=id(p,'bot-profile');await expect(profile).toBeVisible();assert(Number(await profile.getAttribute('data-cash'))>=0&&Number(await profile.getAttribute('data-token-holdings'))>=0);
  await nav(p,'studio');const titles={report:'Репортаж с кольца Луны',rumor:'Слух о вымышленном совином клубе',fake:'Выдумка о лунном совете',debunk:'Опровержение истории о совете'};
  for(const [kind,title] of Object.entries(titles)){
   await id(p,'studio-news-coin').selectOption(c.id);await id(p,'studio-news-kind').selectOption(kind);
   await id(p,'studio-news-title').fill(title);await id(p,'studio-news-body').fill('Игровая заметка о посылках сов, без внешних источников.');
   await id(p,'studio-news-publish').click();await expect(id(p,'studio-open-news').first()).toBeVisible();
   await expect.poll(async()=> (await read(p,studio)).posts.filter(v=>v.kind===kind&&v.title===title&&v.coinId===c.id).length).toBe(1);
  }
  await id(p,'studio-open-news').nth(1).click();await expect(p.locator('#news-evidence h2')).toHaveText(titles.fake);
  await expect(p.locator('#news-evidence')).toContainText(/вымысел|фейк|fake|выдумка/i);await overflow(p);
  await p.locator('#news-evidence').scrollIntoViewIfNeeded();await p.screenshot({path:output+'/studio-news-'+w+'.png',animations:'disabled'});
  await p.locator('#news-evidence').getByRole('button',{name:'MOONQA'}).click();await expect(p.locator('.cp-project h1')).toContainText('MOONQA');
  await p.getByRole('tab',{name:/Новост|News/}).click();await expect(p.locator('body')).toContainText(titles.debunk);
  const ss=await read(p,studio);await p.reload();await expect(id(p,'trade-balance').first()).toBeVisible();assert.deepEqual(await read(p,studio),ss);assert.deepEqual(await read(p,currentLedger),sold);assert.deepEqual((await read(p,'pulsex:v1:guestProgress')).notes,oldProgress.notes);
  const oldAfter=await order(stale,oldLedger,'buy','3');assert.equal(oldAfter.cash,487);assert.deepEqual(await read(p,currentLedger),sold);assert.deepEqual(await read(p,studio),ss);
  await nav(p,'portfolio');await expect(id(p,'trade-history')).toContainText('MOONQA');await overflow(p);
  assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
  report.viewports.push({viewport:[w,h],mobileEmulation:w<500,migratedPriorReceipt:previous.history[0].amm.flow.model,oldCash:previous.cash,afterCustomBuy:afterBuy.cash,afterPartialSell:sold.cash,historyLength:sold.history.length,privateToken:c.ticker,newsKinds:ss.posts.map(p=>p.kind),staleOldTabWriteIsolated:true,invalidMarkupRejected:true,duplicateTickerRejected:true,rosterDOM,rosterTotal:total,paginatedIdentities:sampledRows.size,additionalNetwork:net.length,consoleErrors:errors.length});
  const fresh=await browser.newContext({viewport:{width:w,height:h}}),q=await fresh.newPage();await q.goto(origin+'#studio');await expect(id(q,'studio-token-name')).toBeVisible();assert.equal(await q.getByText('Бумажная луна',{exact:true}).count(),0);assert.equal(await read(q,studio),null);await fresh.close();await ctx.close();
 }
 await writeFile(output+'/browser.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{await browser.close();await new Promise(ok=>srv.close(ok))}
