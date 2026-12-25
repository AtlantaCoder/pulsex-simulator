// Independent guest bonus UI QA. The real credential is neither read nor logged.
// Only the local disposable fixture's public expected digest changes; its strict
// CSP is rebuilt for the exact inline bytes in the same manner as the real build.
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {chromium,expect} from '@playwright/test';
const actual=await readFile(process.env.PULSE_OFFLINE_HTML||'dist-offline/PulseX-Offline.html','utf8');
const source=await readFile('client/src/guest-trading.ts','utf8'), pin=source.match(/hash!==['"]([a-f0-9]{64})['"]/)[1];
const hash=(x,enc='hex')=>createHash('sha256').update(x).digest(enc);
const token=randomBytes(32).toString('hex'),bad=randomBytes(18).toString('hex');
assert.equal(actual.split(pin).length,2,'actual build must embed one credential digest');
const js=actual.match(/<script type="module">([\s\S]*)<\/script>/)[1],replacement=js.replace(pin,hash(token));
assert(actual.includes('sha256-'+hash(js,'base64')));
const fixture=actual.replace(js,()=>replacement).replace('sha256-'+hash(js,'base64'),'sha256-'+hash(replacement,'base64'));
assert.notEqual(fixture,actual);assert(!fixture.includes(token));
let document=actual;const srv=createServer((req,res)=>{if(req.url!=='/pulsex-simulator/'){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(document)});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+srv.address().port+'/pulsex-simulator/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage']});
const report={browser:browser.version(),artifactSHA256:hash(actual),confirmationFixtureSHA256:hash(fixture),fixtureMode:'Only a fresh ephemeral test credential digest replaces the deployment digest; no override exists in production.'},ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),page=await ctx.newPage();
const localWallet=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('pulsex:v1.4.2:guestTrading')||'null'));
const errors=[],requests=[];ctx.on('page',p=>watch(p));
function watch(p){p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});p.on('request',r=>{if(r.url().startsWith('http')&&(r.url()!==origin||r.resourceType()!=='document'))requests.push(r.url())})}
watch(page);
async function open(p,code){await p.goto(origin+'#bonus='+code);await expect(p.locator('dialog[open].bonus-dialog, .bonus-go')).not.toHaveCount(0);await expect.poll(()=>p.evaluate(()=>location.hash)).toBe('#portfolio');}
try{
 await open(page,bad);await page.locator('.bonus-go').click();await expect(page.locator('dialog[open] [role=status]')).toContainText(/не подходит|not valid/i);assert.equal((await localWallet(page))?.cash??500,500);
 document=fixture;await page.goto(origin+'#charts');await page.reload();await expect(page.getByTestId('trade-balance').first()).toContainText('500');
 for(let i=0;i<5;i++){await page.getByTestId('trade-buy').click();await page.getByTestId('trade-amount').fill('7');await page.getByTestId('trade-review').click();await page.getByTestId('trade-confirm').click();await expect.poll(async()=>!!await localWallet(page)||await page.getByTestId('trade-error').isVisible()).toBe(true);if((await localWallet(page))?.cash===493)break;}
 const before=await localWallet(page);assert.equal(before.cash,493);assert.equal(before.revision,1);
 const p2=await ctx.newPage();await Promise.all([open(page,token),open(p2,token)]);await Promise.all([page.locator('.bonus-go').click(),p2.locator('.bonus-go').click()]);
 const status=await Promise.all([page,p2].map(async p=>{await expect(p.locator('dialog[open] [role=status]')).toBeVisible();return p.locator('dialog[open] [role=status]').innerText()}));assert(status.some(m=>/зачислен|added to/i.test(m)));assert(status.some(m=>/уже получил|already received/i.test(m)));
 const after=await localWallet(page);assert.equal(after.cash,1493);assert.deepEqual(after.history,before.history);assert.deepEqual(after.positions,before.positions);assert.equal(after.revision,before.revision);assert.equal(after.guestGrant.cents,100000);
 await page.reload();await open(page,token);await page.locator('.bonus-go').click();await expect(page.locator('dialog[open] [role=status]')).toContainText(/уже получил|already received/);assert.deepEqual(await localWallet(page),after);
 const rawStore=await page.evaluate(()=>JSON.stringify({...localStorage}));assert(!rawStore.includes(token));assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 Object.assign(report,{invalidCodeOnUntouchedBuild:true,cashBefore:before.cash,cashAfter:after.cash,opens:3,sameOriginTabs:2,entitlements:1,previousReceipts:before.history.length,previousPositions:before.positions.length,rawCredentialInStorage:false,extraRequests:0,errors:0});
 const dir=process.env.PULSE_QA_ARTIFACTS||'test-results/studio';await mkdir(dir,{recursive:true});await writeFile(dir+'/bonus.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{await ctx.close();await browser.close();await new Promise(ok=>srv.close(ok))}
