import {test as base,expect, type Page} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
const routes=['pulse','discover','trending','charts','studio','watchlist','portfolio','news','replay','investigations','achievements','profile','settings'];
const test=base.extend<{guard:void}>({guard:[async({page},use,info)=>{
  const exceptions:string[]=[],consoleErrors:string[]=[];
  page.on('pageerror',err=>exceptions.push(err.message));
  page.on('console',msg=>{if(msg.type()==='error')consoleErrors.push(msg.text())});
  await use();
  expect(exceptions,'No uncaught errors or unhandled rejections').toEqual([]);
  const interruption=/fallback|reconnect after/.test(info.title);
  const unexpected=consoleErrors.filter(m=>!(interruption&&/net::ERR_(INTERNET_DISCONNECTED|FAILED|NETWORK_CHANGED)|WebSocket connection to/.test(m)));
  expect(unexpected,'No app/renderer console errors').toEqual([]);
},{auto:true}]});
async function open(page:Page,route='pulse'){
  await page.goto('/#'+route);await expect(page.locator('.net-status.live')).toBeVisible();await page.locator('#px-content h1').waitFor();
}
async function go(page:Page,route:string){await page.evaluate(r=>{location.hash=r},route);await expect(page).toHaveTitle(new RegExp(route,'i'));await page.locator('#px-content h1').waitFor();}
async function noOverflow(page:Page){const b=await page.evaluate(()=>({vw:innerWidth,sw:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth),bad:/\b(NaN|Infinity)\b/.test(document.body.innerText)}));expect(b.sw,'page horizontal overflow at '+b.vw).toBeLessThanOrEqual(b.vw+1);expect(b.bad,'No non-finite numeric labels').toBe(false)}
const sizes=[[360,800],[390,844],[412,915],[768,1024],[1366,768],[1920,1080],[2560,1440]];
for(const [w,h] of sizes)test('13 live routes and responsive viewport '+w+'×'+h,async({page})=>{
  await page.setViewportSize({width:w,height:h}); await open(page);
  await page.evaluate(()=>document.fonts.ready);mkdirSync('docs/screenshots',{recursive:true});
  for(const r of routes){await go(page,r);await noOverflow(page);await expect(page.locator('#px-content')).not.toBeEmpty();
    if(r==='pulse'||(w===390||w===1366)&&['charts','news','investigations','replay'].includes(r)){
      if(r==='charts'||r==='replay')await page.locator('.px-chart-canvas canvas').first().waitFor();
      await page.screenshot({path:'docs/screenshots/'+r+'-'+w+'x'+h+'.png',animations:'disabled',timeout:15000});
    }
  }
});
test('guest watchlist, portfolio, research notes, chart tabs and numeric timeframes',async({page})=>{
 await open(page);
 const first=page.locator('.pulse-card:visible').first();await first.hover();const chosen=await first.locator('.card-identity').evaluate(el=>({title:el.getAttribute('title')!,name:el.querySelector('small')!.textContent!,ticker:el.querySelector('b')!.firstChild!.textContent!.trim()}));
 const c=page.locator('.pulse-card:visible').filter({has:page.getByTitle(chosen.title,{exact:true})}).filter({hasText:chosen.ticker}).first();const name=chosen.name;
 await c.locator('.card-star').click();await c.locator('.card-add').click();await c.locator('.card-identity').click();await expect(page.locator('.cp-project h1')).toContainText(chosen.ticker);
 const id=await page.evaluate(()=>location.hash.slice('#charts/'.length));expect(id).toMatch(/^px-/);await expect(page.locator('.cp-project')).toContainText(name);
 const chart=page.locator('.px-chart').first();for(const t of ['1S','5S','15S','1M','5M','15M','1H','4H','1D']){const k=chart.getByRole('button',{name:t,exact:true});await k.click();await expect(k).toHaveAttribute('aria-pressed','true')}
 for(const i of [1,2,3,4,0])await chart.locator('.px-chart-switches button').nth(i).click();
 await chart.locator('.px-chart-switches button').last().click();await expect(chart).toHaveClass(/full/);await chart.locator('.px-chart-switches button').last().click();
 await expect(chart.locator('canvas').first()).toBeVisible();
 for(const tab of await page.getByRole('tab').all()){await tab.click();await expect(tab).toHaveAttribute('aria-selected','true');await expect(page.locator('#cp-results')).not.toBeEmpty()}
 await page.locator('#coin-note').fill('Compare the publication timeline.');await page.locator('.cp-notes button').click();
 await page.reload();await expect(page.locator('#coin-note')).toHaveValue('Compare the publication timeline.');
 await go(page,'watchlist');await expect(page.locator('.asset-name').first()).toContainText(name);
 await go(page,'portfolio');await expect(page.locator('.asset-name').first()).toContainText(name);await expect(page.locator('article.asset-line .asset-graph b').first()).toContainText('%');
});
test('search, combined filters, sorting, hover freeze and live recovery',async({page})=>{
 await open(page,'discover');const coin=await page.locator('.asset-name small').first().innerText();const field=page.locator('.market-search input');await field.fill(coin);await expect(page.locator('.asset-name').first()).toContainText(coin);await page.locator('.filter-toggle').click();await page.locator('.filter-sheet input[type=number]').fill('999999999999999');await page.locator('.filter-sheet select').first().selectOption('migrated');await page.locator('.filter-sheet .apply').click();await expect(page.locator('.asset-name')).toHaveCount(0);await page.locator('.market-empty button').click();await expect(page.locator('.asset-name').first()).toBeVisible();await page.locator('.sort-control select').selectOption('volume');
 await go(page,'pulse');await page.locator('.topline').hover({position:{x:10,y:10}});await page.locator('.pulse-card:visible').first().hover({position:{x:10,y:10}});await expect(page.locator('.board-hint')).toContainText(/пауз|paused/i);await page.locator('.topline').hover();await expect(page.locator('.board-hint')).not.toContainText(/пауз|paused/i);
 await page.locator('.search-launch').click();await page.locator('dialog input').fill(coin);const result=page.locator('.cmd-result').first();await expect(result).toContainText(coin);const searchedId=await result.getAttribute('data-coin-id');await result.click();await expect(page.locator('.cp-project h1')).toContainText(coin);await expect.poll(()=>decodeURIComponent(new URL(page.url()).hash)).toBe('#charts/'+searchedId);
});
test('true account registration, authenticated progress reload, sign-out, sign-in',async({page})=>{
 await open(page,'profile');const username='qa_'+randomBytes(6).toString('hex'),password=randomBytes(16).toString('hex');await page.locator('.px-side .px-tabs button').last().click();
 await page.locator('input[autocomplete=username]').fill(username);await page.locator('input[type=password]').fill(password);await page.locator('.px-form button[type=submit],.px-form button').last().click();await expect(page.locator('.px-profile h2')).toHaveText(username);
 await go(page,'charts');await page.locator('#coin-note').fill('Saved from independent QA');await page.locator('.cp-notes button').click();await expect(page.locator('.cp-notes button')).toBeDisabled();await page.reload();await expect(page.locator('#coin-note')).toHaveValue('Saved from independent QA');
 await go(page,'profile');await page.locator('.px-side .px-btn').click();await expect(page.locator('input[autocomplete=username]')).toBeVisible();await go(page,'charts');await expect(page.locator('#coin-note')).toHaveValue('');
 await go(page,'profile');await page.locator('.px-side .px-tabs button').first().click();await page.locator('input[autocomplete=username]').fill(username);await page.locator('input[type=password]').fill(password);await page.locator('.px-form button').click();await expect(page.locator('.px-profile h2')).toHaveText(username);await go(page,'charts');await expect(page.locator('#coin-note')).toHaveValue('Saved from independent QA');
});
test('replay fixed seed, scrubbing, speed controls, perspective, save/restore',async({page})=>{
 await open(page,'replay');const sel=page.locator('.px-side > select');await sel.selectOption('px-scene:fraud');const read=()=>page.locator('.px-quote').innerText();const initial=await read();await page.locator('.replay-deck button').last().click();
 await sel.selectOption('px-scene:panic');await sel.selectOption('px-scene:fraud');await expect.poll(read).toBe(initial);
 const speed=page.locator('.replay-deck select');for(const v of ['0.5','1','2','5','10'])await speed.selectOption(v);
 await page.locator('.replay-deck .primary').click();await expect.poll(()=>page.locator('.replay-deck input').inputValue()).not.toBe('48');await page.locator('.replay-deck .primary').click();await page.locator('.px-tools select').last().selectOption('npc');
 await page.locator('.replay-deck input').fill('18');await expect(page.locator('.replay-deck code')).toContainText('18');await page.locator('.px-side form input').last().fill('QA archive');await page.locator('.px-side form').last().locator('button').click();await expect(page.locator('.px-save')).toContainText('QA archive');await page.reload();await page.locator('.px-save button').first().click();await expect(page.locator('.replay-deck code')).toContainText('18');await expect(page.locator('.px-side form input').first()).toHaveValue('px-scene:fraud');await page.locator('.px-save button').last().click();await page.locator('.px-save button').last().click();await expect(page.locator('.px-save')).toHaveCount(0);
});
test('investigation debrief, profile history, achievements, training and settings',async({page})=>{
 await open(page,'investigations');await page.locator('.px-case').first().click();await page.locator('.px-options input').first().check();await page.locator('.px-dossier button.primary').click();await expect(page.locator('.px-verdict')).toContainText('XP');await go(page,'profile');await expect(page.locator('.px-record').first()).toContainText('XP');await page.locator('.px-block').first().locator('button').click();for(let i=0;i<3;i++)await page.locator('.px-block').first().locator('button').click();await expect(page.locator('.px-block').first().locator('.px-badge')).toBeVisible();await go(page,'achievements');await expect(page.locator('.px-ach').first()).toBeVisible();await go(page,'settings');await page.locator('.px-setting select').first().selectOption('en');await expect(page.locator('html')).toHaveAttribute('lang','en');await page.getByRole('switch').click();await page.getByLabel('Panel layout').selectOption('wide');await page.reload();await expect(page.locator('html')).toHaveAttribute('data-power','low');await expect(page.locator('html')).toHaveAttribute('data-density','wide');await expect(page.getByRole('heading',{name:'Settings',exact:true})).toBeVisible();
});
test('news-to-coin graph and distinct propagation metadata',async({page})=>{
 await open(page,'news');const story=page.locator('.px-post').filter({has:page.locator('.px-flex button')}).last();await story.locator('.px-post-meta').click();await expect(page.locator('.px-timeline li').first()).toBeVisible();await expect(page.locator('.px-reply').first()).toBeVisible();await page.locator('.px-side .px-flex button').first().click();await expect(page.locator('.cp-project')).toBeVisible();await page.getByRole('tab',{name:/Новост|News/}).click();await expect(page.locator('#cp-results .cp-news-link').first()).toBeVisible()
});
test('mobile menu, stage selector, local session fallback and websocket reconnection',async({page,context})=>{
 await page.setViewportSize({width:390,height:844});await open(page);await page.locator('.stage-tabs button').last().click();await expect(page.locator('.stage-tabs button').last()).toHaveAttribute('aria-pressed','true');await page.locator('.mobile-launch').click();await page.getByRole('dialog').getByRole('button',{name:/Настройки|Settings/}).click();await expect(page).toHaveTitle(/settings/i);
 await go(page,'pulse');await context.setOffline(true);
 // Force socket close as well as disabling network: Chromium offline mode only affects new requests on some builds.
 await page.evaluate(()=>window.dispatchEvent(new Event('offline')));await page.routeWebSocket('**/ws',route=>route.close());
 await page.goto('about:blank');await context.setOffline(false);await page.route('**/api/market',r=>r.abort('failed'));await page.goto('/');await expect(page.locator('.net-status.offline')).toBeVisible();await expect(page.locator('.pulse-card:visible').first()).toBeVisible();await page.unroute('**/api/market');await page.unrouteAll(); // WebSocket routes do not need to be removed for a new page context
 const fresh=await context.newPage();await open(fresh);await expect(fresh.locator('.net-status.live')).toBeVisible();await fresh.close()
});
test('same document real WebSocket reconnect after one simulated transport drop',async({page})=>{
 let n=0,id='';await page.routeWebSocket('**/ws',ws=>{const target=ws.connectToServer();n++;target.onMessage(frame=>{ws.send(frame);if(n===1&&String(frame).includes('"type":"tick"')&&!id){id='seen';ws.close({code:1001,reason:'simulated disconnect'});target.close()}})});
 await open(page);await expect.poll(()=>n,{timeout:14000}).toBeGreaterThan(1);await expect(page.locator('.net-status.live')).toBeVisible()
});
test('production navigation and render measurements',async({page,browser})=>{
 await page.setViewportSize({width:1366,height:768});const t=Date.now();await open(page);await expect(page.locator('.pulse-card:visible').first()).toBeVisible();const ready=Date.now()-t;
 const phases=await page.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;return{domContentLoadedMs:Math.round(n.domContentLoadedEventEnd),loadMs:Math.round(n.loadEventEnd),resources:performance.getEntriesByType('resource').length,renderedCards:document.querySelectorAll('.pulse-card').length,marketSize:document.querySelector('.summary-cell strong')?.textContent}});
 const perf=await page.evaluate(async()=>{const times:number[]=[];let last=0;await new Promise<void>(resolve=>{const frame=(ts:number)=>{if(last)times.push(ts-last);last=ts;if(times.length<90)requestAnimationFrame(frame);else resolve()};requestAnimationFrame(frame)});times.sort((a,b)=>a-b);return{frames:times.length,p50Ms:Number(times[45].toFixed(2)),p95Ms:Number(times[85].toFixed(2)),longestMs:Number(times[89].toFixed(2))}});
 mkdirSync('test-results',{recursive:true});writeFileSync('test-results/browser-metrics.json',JSON.stringify({browser:browser.version(),viewport:'1366x768',readyMs:ready,...phases,...perf},null,2));expect(phases.renderedCards).toBeGreaterThan(0);expect(phases.renderedCards).toBeLessThan(80)
});
test('desktop sidebar buttons, keyboard command and Escape focus restoration',async({page})=>{
 await open(page);const menu=page.locator('.desktop-rail .nav-item');expect(await menu.count()).toBe(13);
 for(const [index,r] of ['discover','pulse','trending','charts','studio','watchlist','portfolio','news','replay','investigations','achievements','profile','settings'].entries()){
  await menu.nth(index).click();await expect(page).toHaveTitle(new RegExp(r,'i'));await expect(menu.nth(index)).toHaveAttribute('aria-current','page');await page.locator('#px-content h1').waitFor();
 }
 const launch=page.locator('.search-launch');await launch.focus();await page.keyboard.press('Control+k');await expect(page.locator('dialog[open] input')).toBeFocused();await page.keyboard.press('Escape');await expect(page.locator('dialog[open]')).toHaveCount(0);await expect(launch).toBeFocused();
});
