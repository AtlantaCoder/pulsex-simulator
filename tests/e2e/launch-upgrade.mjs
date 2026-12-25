// Desktop exact byte test: old v1.4.1 edition with old-source-generated wallet and
// Studio fixture, upgraded on same origin. No real credentials or secret links.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
import {chromium,expect as baseExpect} from '@playwright/test';
const expect=baseExpect.configure({timeout:45000}),digest=b=>createHash('sha256').update(b).digest('hex');
const previous=await readFile(process.env.PULSE_PREVIOUS_HTML),current=await readFile(process.env.PULSE_OFFLINE_HTML||'dist-offline/PulseX-Offline.html');assert.equal(digest(previous),'6ece03e119d8939f5b7931d68f4c163ab22506058a7a411b6c232b4db7f2446b');
const fixture=JSON.parse(await readFile('engine/fixtures/v14-legacy-broadcast.json','utf8'));assert(fixture.account.guestGrant&&fixture.account.history.length>0&&fixture.studio.coins.length===1);
let doc=previous;const path='/pulsex-simulator/',srv=createServer((req,res)=>{if(req.url!==path){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(doc)});await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+srv.address().port+path;
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage']});const out=process.env.PULSE_QA_ARTIFACTS||'test-results/launch';await mkdir(out,{recursive:true});
try{
 const ctx=await b.newContext({viewport:{width:1366,height:768},locale:'ru-RU'});await ctx.addInitScript(f=>{if(location.origin.startsWith('http')&&!localStorage.getItem('pulse-fixture-applied')){localStorage.setItem('pulse-fixture-applied','yes');localStorage.setItem('pulsex:v1.4.1:guestTrading',JSON.stringify(f.account));localStorage.setItem('pulsex:v1.4.1:guestStudio',JSON.stringify(f.studio));localStorage.setItem('pulsex:v1:clock',JSON.stringify({seed:f.seed,count:120,tick:f.tick,revision:1}));}},fixture);
 const p=await ctx.newPage();p.setDefaultTimeout(45000);const id=k=>p.getByTestId(k),read=k=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),k);
 const errors=[],network=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});p.on('request',r=>{if(r.url().startsWith('http')&&(r.url()!==origin||r.resourceType()!=='document'))network.push(r.url())});
 await p.goto(origin+'#studio');await expect(id('studio-open-coin')).toHaveCount(1);assert.deepEqual(await read('pulsex:v1.4.1:guestTrading'),fixture.account);doc=current;await p.reload();await expect(id('studio-open-coin')).toHaveCount(1);
 assert.deepEqual(await read('pulsex:v1.7.1:guestTrading'),fixture.account);assert.deepEqual(await read('pulsex:v1.7.1:guestStudio'),fixture.studio);console.log('old migrated');
 await id('studio-token-name').fill('Новый испытательный маяк');await id('studio-token-ticker').fill('DESKQA');await id('studio-token-description').fill('Исследование полностью вымышленного рынка.');await id('studio-token-create').click();
 const receipt=id('studio-launch-receipt');await expect(receipt).toBeVisible();const recipients=Number(await receipt.getAttribute('data-recipients'));assert.equal(recipients,40992);
 const state=await read('pulsex:v1.7.1:guestStudio'),coin=state.coins.at(-1);assert.equal(state.coins.length,2);assert.deepEqual(state.posts,fixture.studio.posts);assert.equal(coin.broadcastLaunch,true);assert.equal(state.coins[0].broadcastLaunch,undefined);assert.deepEqual(await read('pulsex:v1.7.1:guestTrading'),fixture.account);
 await id('studio-open-launch-board').click();const pinned=id('featured-launch');await expect(pinned).toBeVisible();await expect(pinned.locator('[data-featured-coin-id]').first()).toHaveAttribute('data-featured-coin-id',coin.id);assert.equal(await pinned.locator('[data-featured-coin-id="'+state.coins[0].id+'"]').count(),0);
 await p.screenshot({path:out+'/launch-featured-desktop.png',animations:'disabled'});await p.reload();await expect(id('featured-launch')).toBeVisible();assert.deepEqual(await read('pulsex:v1.7.1:guestTrading'),fixture.account);assert.deepEqual(await read('pulsex:v1.7.1:guestStudio'),state);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
 const report={oldSHA256:digest(previous),newSHA256:digest(current),viewport:[1366,768],browser:b.version(),oldWalletCash:fixture.account.cash,oldTradeReceipts:fixture.account.history.length,priorGrantAndStateIdentical:true,priorLaunchNotRepromoted:true,newLaunchRecipients:recipients,featuredReloadPersists:true,consoleErrors:errors.length,externalRequests:network.length};
 await writeFile(out+'/upgrade.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}finally{await b.close();await new Promise(ok=>srv.close(ok))}
