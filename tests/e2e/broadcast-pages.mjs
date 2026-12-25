// Verify exact new and old Pages HTML. The
// old bonus-bearing ledger was generated against the previous source commit.
import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
import {chromium,expect as baseExpect} from '@playwright/test';
import {createMarket,EPOCH} from '../../engine/src/index.ts';
const expect=baseExpect.configure({timeout:45000});
const current=await readFile(process.env.PULSE_OFFLINE_HTML||'dist-offline/PulseX-Offline.html');
const previous=await readFile(process.env.PULSE_PREVIOUS_HTML);
const digest=(a,enc='hex')=>createHash('sha256').update(a).digest(enc);
assert.equal(digest(previous),'029274804a036777ade750c4095562f3a8df0bf871b8b69e4a51465d76c1c180');
const previousFixture=JSON.parse(await readFile('engine/fixtures/v14-legacy-broadcast.json','utf8')),prior=previous;
assert.equal(previousFixture.commit,'dbf2eee');assert(previousFixture.account.guestGrant&&previousFixture.account.history.length>0&&previousFixture.studio.posts.every(p=>!p.broadcast));
const output=process.env.PULSE_QA_ARTIFACTS||'test-results/broadcast';await mkdir(output,{recursive:true});
let doc=prior;const path='/pulsex-simulator/',srv=createServer((req,res)=>{if(req.url!==path){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(doc)});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+srv.address().port+path;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage']});
const report={browser:browser.version(),artifactSHA256:digest(current),previousSHA256:digest(previous),previousSourceGeneratedMigrationFixture:previousFixture.commit,viewports:[]};
const id=(p,k)=>p.getByTestId(k),K0='pulsex:v1.4:',K='pulsex:v1.8.1:';
const read=(p,k)=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)||'null'),k),nav=(p,r)=>p.evaluate(x=>location.hash=x,r);
async function overflow(p){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.body.scrollWidth<=innerWidth+1&&!/\b(NaN|Infinity)\b/.test(document.body.innerText)));}
async function mint(p,name,ticker){await id(p,'studio-token-name').fill(name);await id(p,'studio-token-ticker').fill(ticker);await id(p,'studio-token-theme').selectOption('space');await id(p,'studio-token-description').fill('Безобидный персонаж вымышленного рынка.');await id(p,'studio-token-create').click();}
async function publish(p,coin,kind,title){await id(p,'studio-news-coin').selectOption(coin);await id(p,'studio-news-kind').selectOption(kind);await id(p,'studio-news-title').fill(title);await id(p,'studio-news-body').fill('Вымышленная игровая заметка о лунных совах.');await id(p,'studio-news-publish').click();}
async function profile(p,coin,news){
 await nav(p,'charts/'+coin);await expect(p.locator('.px-chart-canvas canvas').first()).toBeVisible();await id(p,'open-bot-roster').click();const roster=id(p,'bot-roster');await expect(roster).toBeVisible();assert.equal(Number(await roster.getAttribute('data-total')),336);
 await roster.locator('button[data-bot-id]').first().click();const prof=id(p,'bot-profile');await expect(prof).toBeVisible();const inbox=id(p,'bot-news-inbox');await expect(inbox).toBeVisible();
 const msg=inbox.locator('[data-aware-news-id="'+news.id+'"]');await expect(msg).toBeVisible();await expect(msg).toContainText(news.title);assert.equal(Number(await msg.getAttribute('data-seen-at')),EPOCH+news.createdTick);
 assert(Number(await prof.getAttribute('data-cash'))>=0&&Number(await prof.getAttribute('data-token-holdings'))>=0);
 return prof;
}
try{
 for(const [w,h] of [[390,844],[1366,768]]){
  doc=prior;const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:w<500,hasTouch:w<500,locale:'ru-RU'}),p=await ctx.newPage();p.setDefaultTimeout(45000);
  const errors=[],network=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('request',r=>{if(r.url().startsWith('http')&&(r.url()!==origin||r.resourceType()!=='document'))network.push(r.url())});p.on('websocket',r=>network.push(r.url()));
  await ctx.addInitScript(fixture=>{if(location.origin.startsWith('http')&&!localStorage.getItem('pulse-fixture-applied')){localStorage.setItem('pulse-fixture-applied','yes');localStorage.setItem('pulsex:v1.4:guestTrading',JSON.stringify(fixture.account));localStorage.setItem('pulsex:v1.4:guestStudio',JSON.stringify(fixture.studio));localStorage.setItem('pulsex:v1:clock',JSON.stringify({seed:fixture.seed,count:120,tick:fixture.tick,revision:1}));}},previousFixture);
  await p.goto(origin+'#studio');await expect(id(p,'studio-open-coin')).toHaveCount(1);const c=(await read(p,K0+'guestStudio')).coins[0];
  const wallet=await read(p,K0+'guestTrading'),oldState=await read(p,K0+'guestStudio');assert.deepEqual(wallet,previousFixture.account);assert.deepEqual(oldState,previousFixture.studio);
  const stale=await ctx.newPage();await stale.goto(origin+'#studio');await expect(id(stale,'studio-token-name')).toBeVisible();
  doc=current;await p.reload();await expect(id(p,'studio-token-name')).toBeVisible();assert.deepEqual(await read(p,K+'guestTrading'),wallet);assert.deepEqual(await read(p,K+'guestStudio'),oldState);
  await mint(p,'Тихий внутренний спутник','OTHERQA');await expect(id(p,'studio-open-coin')).toHaveCount(2);const other=(await read(p,K+'guestStudio')).coins[1];
  const title='Проверочная игровая выдумка про спутник';await publish(p,c.id,'fake',title);
  const result=id(p,'studio-broadcast-receipt');await expect(result).toBeVisible();
  const updated=await read(p,K+'guestStudio'),msg=updated.posts.at(-1),state=updated;assert.equal(msg.title,title);assert.equal(msg.broadcast,true);
  const activeEngine=createMarket(msg.seed,{count:120}).setStudio(state).seek(msg.createdTick);
  const snap=activeEngine.snapshot(),active=snap.coins.filter(c=>c.listedAt<=snap.time&&c.listedUntil>=snap.time),count=active.length*336;
  assert.equal(Number(await result.getAttribute('data-recipients')),count);assert.equal(Number(await result.getAttribute('data-pools')),active.length);assert.equal(Number(await result.getAttribute('data-delivered-at')),EPOCH+msg.createdTick);
  await result.scrollIntoViewIfNeeded();await overflow(p);await p.screenshot({path:output+'/broadcast-studio-'+w+'.png',animations:'disabled'});
  await id(p,'studio-open-news').first().click();await expect(p.locator('#news-evidence h2')).toHaveText(title);const delivery=p.locator('#news-evidence [data-studio-delivery="'+msg.id+'"]');await expect(delivery).toBeVisible();await expect(p.locator('#news-evidence')).toContainText(/игровой фейк|fictional falsehood/i);
  await delivery.scrollIntoViewIfNeeded();await p.screenshot({path:output+'/broadcast-news-'+w+'.png',animations:'disabled'});
  const stable=active.filter(x=>x.id.startsWith('px-')).sort((a,b)=>b.listedUntil-a.listedUntil)[0];
  await profile(p,other.id,msg);const prof=await profile(p,stable.id,msg);await prof.scrollIntoViewIfNeeded();await overflow(p);await p.screenshot({path:output+'/broadcast-npc-'+w+'.png',animations:'disabled'});
  await p.reload();const freshProfile=await profile(p,stable.id,msg);await expect(freshProfile).toBeVisible();assert.deepEqual(await read(p,K+'guestStudio'),state);assert.deepEqual(await read(p,K+'guestTrading'),wallet);
  await nav(p,'replay');await expect(p.locator('.px-chart canvas').first()).toBeVisible();const slider=p.getByRole('slider',{name:/Перемотка|Timeline scrubber/});await p.getByRole('button',{name:/В начало|Go to start/}).click();await expect(slider).toHaveValue('0');await expect(p.locator('.replay-deck code')).toHaveText('T + 0');
  assert.equal(await p.getByText(title,{exact:true}).count(),0);
  await nav(p,'studio');await expect(id(p,'studio-token-name')).toBeVisible();await mint(stale,'Старая вкладка','STALEQA');await expect.poll(async()=> (await read(stale,K0+'guestStudio')).coins.length).toBe(2);assert.deepEqual(await read(p,K+'guestStudio'),state);assert.deepEqual(await read(p,K+'guestTrading'),wallet);
  await overflow(p);assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  const cold=await browser.newContext({viewport:{width:w,height:h}}),q=await cold.newPage();await q.goto(origin+'#news/'+msg.id);await expect(q.locator('#news-evidence')).toBeVisible();assert.equal(await q.getByText(title,{exact:true}).count(),0);assert.equal(await read(q,K+'guestStudio'),null);await cold.close();
  report.viewports.push({viewport:[w,h],priorWalletCash:wallet.cash,priorReceipts:wallet.history.length,priorGrantMigrated:true,oldUnmarkedPostPreserved:true,actualDeliveredPools:active.length,actualRecipients:count,immediateSameTick:true,newsMarkedFake:true,unrelatedCustomAndBaseProfiles:true,privateStateReloaded:true,staleTabIsolated:true,replayBeforePostNoLeak:true,otherBrowserContextNoLeak:true,networkRequests:network.length,consoleErrors:errors.length});await ctx.close();
  await writeFile(output+'/progress.json',JSON.stringify(report,null,2)+'\n');console.log('Viewport passed:',w,h);
 }
 await writeFile(output+'/browser.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{await browser.close();await new Promise(ok=>srv.close(ok))}
