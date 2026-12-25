// Final v1.4.2 Pages bytes, genuine touch/mobile Chromium, no external services.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
import {chromium,expect as baseExpect} from '@playwright/test';
const expect=baseExpect.configure({timeout:45000});
const bytes=await readFile(process.env.PULSE_OFFLINE_HTML||'dist-offline/PulseX-Offline.html'),sha=createHash('sha256').update(bytes).digest('hex');
const srv=createServer((req,res)=>{if(req.url!=='/pulsex-simulator/'){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(bytes)});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+srv.address().port+'/pulsex-simulator/';
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage']});
const out=process.env.PULSE_QA_ARTIFACTS||'test-results/launch';await mkdir(out,{recursive:true});
try{
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ru-RU'});p.setDefaultTimeout(45000);
 const errors=[],network=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});p.on('request',r=>{if(r.url().startsWith('http')&&(r.url()!==origin||r.resourceType()!=='document'))network.push(r.url())});
 const nav=route=>p.evaluate(r=>{location.hash=r},route),id=key=>p.getByTestId(key),K='pulsex:v1.7.1:guestStudio';
 await p.goto(origin+'#studio');await expect(id('studio-token-name')).toBeVisible();console.log('studio loaded');
 const baseIds=await id('studio-news-coin').locator('option[value^="px-"]').evaluateAll(x=>x.map(e=>e.value));assert.equal(baseIds.length,120);
 await id('studio-token-name').fill('Лунный маяк');await id('studio-token-ticker').fill('BEACONQA');await id('studio-token-description').fill('Вымышленный персонаж игрового рынка.');await id('studio-token-theme').selectOption('space');await id('studio-token-create').click();
 const receipt=id('studio-launch-receipt');await expect(receipt).toBeVisible();const recipients=Number(await receipt.getAttribute('data-recipients')),pools=Number(await receipt.getAttribute('data-pools'));assert.equal(recipients,40656);assert.equal(pools,121);
 const state=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),K);assert.equal(state.coins.length,1);assert.equal(state.posts.length,0);const coin=state.coins[0];assert.equal(coin.broadcastLaunch,true);assert.equal(coin.ticker,'BEACONQA');
 const launchId='launch:'+coin.id;assert.equal(await receipt.locator('[data-studio-delivery]').getAttribute('data-studio-delivery'),launchId);await receipt.scrollIntoViewIfNeeded();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.screenshot({path:out+'/launch-receipt-mobile.png',animations:'disabled'});console.log('launch delivered',recipients);
 await id('studio-open-launch-board').click();await expect(p).toHaveURL(/#pulse$/);
 const featured=id('featured-launch'),target=featured.locator('[data-featured-coin-id="'+coin.id+'"]');
 const pinned=[];for(const route of ['pulse','discover','trending']){await nav(route);await expect(featured).toBeVisible();await expect(target).toBeVisible();await expect(target).toContainText('BEACONQA');assert.equal(Number(await target.getAttribute('data-launch-recipients')),40656);assert(Number(await target.getAttribute('data-launch-seconds'))>0);await featured.scrollIntoViewIfNeeded();await expect(featured.locator('[data-featured-coin-id]').first()).toHaveAttribute('data-featured-coin-id',coin.id);pinned.push(route);if(route==='pulse')await p.screenshot({path:out+'/launch-featured-mobile.png',animations:'disabled'});}
 await nav('charts/'+baseIds.at(-1));await expect(p.locator('.px-chart-canvas canvas').first()).toBeVisible();await id('open-bot-roster').click();await id('bot-roster').locator('button[data-bot-id]').first().click();const msg=p.locator('[data-aware-news-id="'+launchId+'"]');await expect(msg).toBeVisible();await expect(msg).toContainText('Лунный маяк');
 await msg.scrollIntoViewIfNeeded();await p.screenshot({path:out+'/launch-inbox-mobile.png',animations:'disabled'});await p.reload();await id('open-bot-roster').click();await id('bot-roster').locator('button[data-bot-id]').first().click();await expect(p.locator('[data-aware-news-id="'+launchId+'"]')).toBeVisible();
 assert.deepEqual(errors,[]);assert.deepEqual(network,[]);const report={sha,browser:b.version(),viewport:[390,844],pools,recipients,createdCoinId:coin.id,pinnedRoutes:pinned,unrelatedNPCInbox:true,launchDidNotConsumeNewsQuota:state.posts.length===0,privateLaunchReloaded:true,consoleErrors:errors.length,externalRequests:network.length};await writeFile(out+'/mobile.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}finally{await b.close();await new Promise(ok=>srv.close(ok))}
