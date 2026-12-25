// Focused rendering test of a deterministic future fictional Chinese-language theme.
// Run after build:offline using node --import tsx tests/e2e/crowd-theme.mjs.
import {createMarket} from '../../engine/src/index.ts';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
const artifact=await readFile(process.env.PULSE_OFFLINE_HTML||'dist-offline/PulseX-Offline.html');
const output=process.env.PULSE_QA_ARTIFACTS||'test-results/crowd-theme';await mkdir(output,{recursive:true});
const seed='pulsex-lab-01',count=120,e=createMarket(seed,{count});
let selected;
for(let tick=0;tick<=2200&&!selected;tick+=10){
 e.seek(tick);const snap=e.snapshot();
 const candidate=snap.coins.find(c=>c.theme==='cn'&&c.waveActive&&c.listedUntil-snap.time>=20);
 if(candidate){const wave=e.fills(candidate.id,Math.max(candidate.listedAt,candidate.marketTime-10),candidate.marketTime+1,50000);if(wave.some(p=>p.wave&&p.side==='buy'))selected={tick,id:candidate.id,ticker:candidate.ticker,name:candidate.name,themeName:candidate.themeName};}
}
assert(selected,'actual future themed wave must be reachable in the engine');
const server=createServer((req,res)=>{if(req.url!=='/pulsex-simulator/'){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(artifact)});
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
const origin='http://127.0.0.1:'+server.address().port+'/pulsex-simulator/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage']});
const report={browser:browser.version(),artifactSHA256:createHash('sha256').update(artifact).digest('hex'),fixture:{seed,count,...selected},viewports:[]};
try{
 for(const [w,h] of [[390,844],[1366,768]]){
  const context=await browser.newContext({viewport:{width:w,height:h},locale:'ru-RU'});
  await context.addInitScript(clock=>{localStorage.setItem('pulsex:v1:clock',JSON.stringify(clock))},{seed,count,tick:selected.tick,revision:1});
  const page=await context.newPage();page.setDefaultTimeout(16000);
  const errors=[],extra=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.on('request',req=>{if(req.url().startsWith('http')&&(req.url()!==origin||req.resourceType()!=='document'))extra.push(req.resourceType()+':'+req.url())});page.on('websocket',ws=>extra.push('websocket:'+ws.url()));
  await page.goto(origin+'#discover');await expect(page.locator('.asset-name').first()).toBeVisible();
  await page.locator('.filter-toggle').click();await page.getByLabel('Китайскоязычные мем-темы').check();
  await page.locator('.filter-sheet .apply').click();await expect(page.locator('.asset-name .market-theme-cn').first()).toBeVisible();
  assert.equal(await page.locator('.asset-name').count(),await page.locator('.asset-name .market-theme-cn').count());
  await page.screenshot({path:output+'/theme-filter-'+w+'.png',animations:'disabled'});
  await page.evaluate(id=>location.hash='charts/'+id,selected.id);
  await expect(page.getByTestId('coin-theme-cn')).toBeVisible();await expect(page.locator('.cp-project h1')).toContainText(selected.ticker);await expect(page.locator('.cp-project')).toContainText(selected.themeName);
  const hanLoaded=await page.evaluate(async()=>{await document.fonts.ready;return [...document.fonts].some(f=>f.family.includes('PulseX Han')&&f.status==='loaded')&&document.fonts.check('16px "PulseX Han"','中文云团漫游')});assert(hanLoaded,'bundled local Han font must load when theme renders');
  const waveBadge=await page.getByTestId('wave-active').isVisible();
  await expect(page.locator('.px-chart-canvas canvas').first()).toBeVisible();
  await page.getByRole('tab',{name:/Активность|Activity/}).click();await expect(page.getByTestId('market-tape')).toBeVisible();await expect(page.locator('tr[data-wave=true][data-bot-language=zh]').first()).toBeVisible();
  await expect(page.getByTestId('open-bot-roster')).toBeVisible();await page.getByTestId('open-bot-roster').click();
  const roster=page.getByTestId('bot-roster');await expect(roster).toBeVisible();
  const match=roster.locator('[data-bot-language="zh"]').first();
  // Language-style metadata is not the actor's nationality or trading signal.
  // Some roster rows may have a badge inside rather than on the row itself.
  await expect(match).toBeVisible();const row=match.locator('xpath=ancestor-or-self::button[@data-bot-id]').first();
  await row.click();await expect(page.getByTestId('bot-profile')).toBeVisible();
  const profile=page.getByTestId('bot-profile');assert(await profile.evaluate(el=>el.matches('[data-bot-language="zh"]')||!!el.querySelector('[data-bot-language="zh"]')));
  await profile.scrollIntoViewIfNeeded();await profile.screenshot({path:output+'/theme-profile-'+w+'.png',animations:'disabled'});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.body.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);assert.deepEqual(extra,[]);
  report.viewports.push({viewport:[w,h],actualThemeBadge:true,hanLoaded,actualWaveTapeRow:true,waveBadgeObserved:waveBadge,filteredList:true,actualBotProfile:true,noOverflow:true,consoleErrors:errors.length,network:extra.length});
  await context.close();
 }
 console.log(JSON.stringify(report,null,2));await writeFile(output+'/results.json',JSON.stringify(report,null,2)+'\n');
}finally{await browser.close();await new Promise(ok=>server.close(ok));}
