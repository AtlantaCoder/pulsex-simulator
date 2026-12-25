import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium,expect} from '@playwright/test';
// Exercise the same hosted application bytes at its actual Pages URL, while
// isolating a synthetic guest and keeping all external requests read-only.
const bytes=await readFile(process.env.PULSE_HOSTED_HTML||'pages/index.html');
const url='https://atlantacoder.github.io/pulsex-simulator/';
const feed=await readFile('shared/real-news-snapshot.json');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage']});
try {
 const context=await browser.newContext({viewport:{width:1366,height:768}});
 await context.route('**/*',r=>r.request().url()===url?r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:bytes}):r.request().url()==='https://raw.githubusercontent.com/AtlantaCoder/pulsex-simulator/news-feed/news-feed.json'?r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:feed}):r.abort());
 await context.addInitScript(()=>localStorage.setItem('pulsex:v1:clock',JSON.stringify({seed:'pulsex-lab-01',count:120,tick:4,revision:1})));
 const page=await context.newPage();page.setDefaultTimeout(90_000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url+'#discover');
 await expect(page.getByTestId('npc-launch-summary')).toBeVisible({timeout:90_000});
 await page.locator('.search-launch').click();
 await page.locator('dialog input').fill('月饼彗星');
 const result=page.locator('.cmd-result').first();
 await expect(result).toContainText('月饼彗星');
 const id=await result.getAttribute('data-coin-id');assert(id);
 await result.click();
 await expect(page.locator('.cp-project h1')).toContainText('月饼彗星',{timeout:90_000});
 assert.equal(decodeURIComponent(new URL(page.url()).hash),'#charts/'+id);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({query:'月饼彗星',id,heading:await page.locator('.cp-project h1').innerText(),sha256:createHash('sha256').update(bytes).digest('hex'),pageErrors:errors.length}));
}finally{await browser.close();}
