import {test, expect as baseExpect, type Page} from '@playwright/test';
import {randomBytes} from 'node:crypto';
import {createMarket,EPOCH} from '../../engine/src/index';
const expect=baseExpect.configure({timeout:45000});
test('Broadcast inbox and exact delivery private to authenticated account; guest and other account do not see it',async({page,browser,baseURL})=>{
 test.setTimeout(200000);const suffix=randomBytes(6).toString('hex'),owner='bcasta'+suffix,other='bcastb'+suffix,password=randomBytes(16).toString('hex');
 const go=(p:Page,hash:string)=>p.evaluate(r=>{location.hash=r},hash),get=async(p:Page)=>{const r=await p.request.get('/api/me');expect(r.status()).toBe(200);return r.json()};
 const register=async(p:Page,name:string)=>{await go(p,'profile');await p.locator('.px-side .px-tabs button').last().click();await p.locator('input[autocomplete=username]').fill(name);await p.locator('input[type=password]').fill(password);await p.locator('.px-form button').last().click();await expect(p.locator('.px-profile h2')).toHaveText(name)};
 const see=async(p:Page,coin:string,post:string)=>{await go(p,'charts/'+coin);await expect(p.locator('.px-chart-canvas canvas').first()).toBeVisible();await p.getByTestId('open-bot-roster').click();await p.getByTestId('bot-roster').locator('button[data-bot-id]').first().click();await expect(p.getByTestId('bot-profile')).toBeVisible();return p.locator('[data-aware-news-id="'+post+'"]')};
 await page.goto('/#profile');await expect(page.locator('.net-status.live')).toBeVisible();await register(page,owner);await go(page,'studio');
 await page.getByTestId('studio-token-name').fill('Private synthetic orbit');await page.getByTestId('studio-token-ticker').fill('BCASTQA');await page.getByTestId('studio-token-description').fill('Fictional token for testing delivery privacy.');await page.getByTestId('studio-token-create').click();await expect(page.getByTestId('studio-open-coin')).toBeVisible();
 const a=await get(page),coin=a.progress.studio.coins[0];await page.getByTestId('studio-news-coin').selectOption(coin.id);await page.getByTestId('studio-news-kind').selectOption('fake');await page.getByTestId('studio-news-title').fill('Fictional orbital headline only in private account');await page.getByTestId('studio-news-body').fill('A private fictional simulation exercise only.');
 await page.getByTestId('studio-news-publish').click();const receipt=page.getByTestId('studio-broadcast-receipt');await expect(receipt).toBeVisible();
 const after=await get(page),post=after.progress.studio.posts[0];expect(post.broadcast).toBe(true);
 const engine=createMarket(post.seed,{count:120}).setStudio(after.progress.studio).seek(post.createdTick),active=engine.snapshot().coins.filter(c=>c.listedAt<=EPOCH+post.createdTick&&c.listedUntil>=EPOCH+post.createdTick);
 expect(Number(await receipt.getAttribute('data-recipients'))).toBe(active.reduce((sum,c)=>sum+engine.detail(c.id)!.participants.length,0));
 const baseline=active.filter(c=>c.id.startsWith('px-')).sort((a,b)=>b.listedUntil-a.listedUntil)[0];await expect(await see(page,baseline.id,post.id)).toBeVisible();
 const ctx=await browser.newContext({baseURL}),q=await ctx.newPage();try{
  await q.goto('/#profile');await expect(q.locator('.net-status.live')).toBeVisible();await expect(await see(q,baseline.id,post.id)).toHaveCount(0);
  await register(q,other);expect((await get(q)).progress.studio.posts).toHaveLength(0);await expect(await see(q,baseline.id,post.id)).toHaveCount(0);await go(q,'news/'+post.id);await expect(q.locator('#news-evidence')).not.toContainText(post.title);
  await page.reload();await expect(page.locator('.net-status.live')).toBeVisible();await expect(await see(page,baseline.id,post.id)).toBeVisible();expect((await get(page)).progress.studio.posts).toEqual(after.progress.studio.posts);expect((await get(page)).progress.trading).toEqual(after.progress.trading);
 } finally{await ctx.close()}
});
