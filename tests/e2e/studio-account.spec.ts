// Real Fastify + disposable PostgreSQL; no mocked API or auth routes.
import {test, expect, type Page} from '@playwright/test';
import {randomBytes} from 'node:crypto';
test('Studio: guest, two accounts and wallet stay isolated across identity changes',async({page,browser,baseURL})=>{
 const fault:string[]=[];page.on('pageerror',e=>fault.push(e.message));
 const userA='lab'+randomBytes(6).toString('hex'),userB='lab'+randomBytes(6).toString('hex'),pw=randomBytes(16).toString('hex');
 const go=(p:Page,hash:string)=>p.evaluate(r=>{location.hash=r},hash);
 const get=async(p:Page)=>{const r=await p.request.get('/api/me');expect(r.status()).toBe(200);return r.json()};
 const form=async(p:Page,name:string,signUp:boolean)=>{await go(p,'profile');await p.locator('.px-side .px-tabs button').nth(signUp?1:0).click();await p.locator('input[autocomplete=username]').fill(name);await p.locator('input[type=password]').fill(pw);await p.locator('.px-form button').last().click();await expect(p.locator('.px-profile h2')).toHaveText(name)};
 const create=async(p:Page,name:string,ticker:string)=>{await go(p,'studio');await p.getByTestId('studio-token-name').fill(name);await p.getByTestId('studio-token-ticker').fill(ticker);await p.getByTestId('studio-token-description').fill('Private synthetic project for profile isolation.');await p.getByTestId('studio-token-create').click();await expect(p.getByTestId('studio-open-coin')).toBeVisible()};
 const logout=async(p:Page)=>{await go(p,'profile');await p.locator('.px-side .px-btn').click();await expect(p.locator('input[autocomplete=username]')).toBeVisible()};
 await page.goto('/#studio');await expect(page.locator('.net-status.live')).toBeVisible();await create(page,'Guest station','GSTQA');
 await form(page,userA,true);await go(page,'studio');await expect(page.getByTestId('studio-token-name')).toBeVisible();await expect(page.getByTestId('studio-open-coin')).toHaveCount(0);await create(page,'Private moon lab','MOONQA');
 let a=(await get(page)).progress;expect(a.studio.coins).toHaveLength(1);const c=a.studio.coins[0];await page.getByTestId('studio-news-coin').selectOption(c.id);await page.getByTestId('studio-news-kind').selectOption('fake');await page.getByTestId('studio-news-title').fill('Fictional falling moon');await page.getByTestId('studio-news-body').fill('A private fictional dispatch in this simulation.');await page.getByTestId('studio-news-publish').click();await expect(page.getByTestId('studio-open-news')).toBeVisible();a=(await get(page)).progress;expect(a.studio.posts).toHaveLength(1);
 const bctx=await browser.newContext({baseURL}),b=await bctx.newPage();
 try{
  await b.goto('/#profile');await expect(b.locator('.net-status.live')).toBeVisible();await form(b,userB,true);expect((await get(b)).progress.studio.coins).toHaveLength(0);
  await go(b,'studio');await expect(b.getByTestId('studio-open-coin')).toHaveCount(0);await create(b,'B private cloud','CLOUDQA');expect((await get(b)).progress.studio.coins.map((x:{ticker:string})=>x.ticker)).toEqual(['CLOUDQA']);
  await go(b,'news/'+a.studio.posts[0].id);await expect(b.locator('#news-evidence')).not.toContainText('Fictional falling moon');
  await go(b,'charts/'+c.id);await expect(b.locator('#px-content h1')).not.toContainText('MOONQA');
  await go(page,'charts/'+c.id);await expect(page.locator('.cp-project h1')).toContainText('MOONQA');
  let done=false;for(let i=0;i<5&&!done;i++){
   await page.getByTestId('trade-buy').click();await page.getByTestId('trade-amount').fill('2');await page.getByTestId('trade-review').click();await expect(page.getByTestId('trade-confirm')).toBeEnabled();
   const r=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().includes('/api/progress'));await page.getByTestId('trade-confirm').click();const s=await r;done=s.status()===200;
   if(!done){const err=await s.json();expect(JSON.stringify(err)).toMatch(/quote|price|slippage/i)}
  }
  expect(done).toBe(true);a=(await get(page)).progress;expect(a.trading.cash).toBe(498);expect(a.trading.history[0].coinId).toBe(c.id);
  const invariant=(await get(b)).progress;expect(invariant.trading.cash).toBe(500);expect(invariant.trading.history).toHaveLength(0);expect(invariant.studio.posts).toHaveLength(0);
  await page.reload();await expect(page.locator('.net-status.live')).toBeVisible();expect((await get(page)).progress.trading).toEqual(a.trading);
  await logout(page);await go(page,'studio');await expect(page.locator('.st-record')).toContainText('Guest station');await expect(page.locator('.st-record')).not.toContainText('Private moon lab');
  await form(page,userA,false);await go(page,'studio');await expect(page.locator('.st-record')).toContainText('Private moon lab');expect((await get(page)).progress.studio).toEqual(a.studio);
  expect(fault).toEqual([]);
 }finally{await bctx.close()}
});
test('full server never grants a guest-only bonus to a signed-in PostgreSQL account',async({page})=>{
 const name='scope'+randomBytes(6).toString('hex'),password=randomBytes(18).toString('hex');
 await page.goto('/#profile');await expect(page.locator('.net-status.live')).toBeVisible();await page.locator('.px-side .px-tabs button').last().click();await page.locator('input[autocomplete=username]').fill(name);await page.locator('input[type=password]').fill(password);await page.locator('.px-form button').last().click();await expect(page.locator('.px-profile h2')).toHaveText(name);
 const before=(await(await page.request.get('/api/me')).json()).progress.trading;
 const writes:string[]=[];page.on('request',r=>{if(r.method()==='POST'&&r.url().includes('/api/progress'))writes.push(r.url())});
 await page.evaluate(()=>{location.hash='bonus=fixture-text-not-a-live-credential'});
 const dialog=page.locator('dialog[open]');await expect(dialog).toContainText(/только в гостевой версии|requires the guest edition/i);await expect(dialog.locator('.bonus-go')).toHaveText(/Закрыть|Close/);await expect(page).toHaveURL(/#portfolio$/);await dialog.locator('.bonus-go').click();
 expect((await(await page.request.get('/api/me')).json()).progress.trading).toEqual(before);expect(before.cash).toBe(500);expect(writes).toEqual([]);
});
