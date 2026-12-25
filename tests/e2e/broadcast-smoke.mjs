import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
import {chromium,expect} from '@playwright/test';
const bytes=await readFile(process.env.PULSE_OFFLINE_HTML||'dist-offline/PulseX-Offline.html'),sha=createHash('sha256').update(bytes).digest('hex');
const srv=createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(bytes)});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+srv.address().port+'/pulsex-simulator/';
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage']});
const out=process.env.PULSE_QA_ARTIFACTS||'test-results/broadcast';await mkdir(out,{recursive:true});
try{
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ru-RU'});p.setDefaultTimeout(45000);
 const errors=[],network=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});p.on('request',r=>{if(r.url().startsWith('http')&&(r.url()!==origin||r.resourceType()!=='document'))network.push(r.url())});
 console.log('goto');await p.goto(origin+'#studio');await expect(p.getByTestId('studio-news-coin')).toBeVisible({timeout:45000});console.log('studio loaded');
 const ids=await p.getByTestId('studio-news-coin').locator('option[value^="px-"]').evaluateAll(x=>x.map(e=>e.value));assert.equal(ids.length,120);
 await p.getByTestId('studio-news-coin').selectOption(ids[0]);await p.getByTestId('studio-news-kind').selectOption('fake');await p.getByTestId('studio-news-title').fill('Сюжет вымышленного рынка');await p.getByTestId('studio-news-body').fill('Лишь игровое сообщение о воображаемом событии.');await p.getByTestId('studio-news-publish').click();
 const receipt=p.getByTestId('studio-broadcast-receipt');await expect(receipt).toBeVisible({timeout:45000});const recipients=Number(await receipt.getAttribute('data-recipients')),pools=Number(await receipt.getAttribute('data-pools'));assert.equal(recipients,40320);assert.equal(pools,120);
 const news=await receipt.getAttribute('data-studio-delivery');assert(news?.startsWith('sn-'));await receipt.scrollIntoViewIfNeeded();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.screenshot({path:out+'/broadcast-smoke-mobile.png',animations:'disabled'});console.log('receipt',recipients);
 await p.evaluate(id=>location.hash='charts/'+id,ids.at(-1));await expect(p.locator('.px-chart-canvas canvas').first()).toBeVisible({timeout:45000});await p.getByTestId('open-bot-roster').click();await p.getByTestId('bot-roster').locator('button[data-bot-id]').first().click();const msg=p.locator('[data-aware-news-id="'+news+'"]');await expect(msg).toBeVisible({timeout:45000});await expect(msg).toContainText('Сюжет вымышленного рынка');await expect(msg).toContainText(/игровой фейк|fictional falsehood/i);
 await p.reload();await p.getByTestId('open-bot-roster').click();await p.getByTestId('bot-roster').locator('button[data-bot-id]').first().click();await expect(p.locator('[data-aware-news-id="'+news+'"]')).toBeVisible({timeout:45000});
 assert.deepEqual(errors,[]);assert.deepEqual(network,[]);const report={sha,browser:b.version(),viewport:[390,844],pools,recipients,unrelatedNPCInbox:true,explicitFakeBadge:true,privateNewsReloaded:true,consoleErrors:errors.length,externalRequests:network.length};await writeFile(out+'/smoke.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}finally{await b.close();await new Promise(ok=>srv.close(ok))}
