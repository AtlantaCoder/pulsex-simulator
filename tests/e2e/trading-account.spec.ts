import { test, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';

// Runs against the real same-origin server + PostgreSQL; no network interception.
test('paper trades: registered account persists across reload and is isolated from guest',async({page})=>{
  const faults:string[]=[];page.on('pageerror',e=>faults.push(e.message));page.on('console',m=>{if(m.type()==='error')faults.push(m.text())});
  const username='trade_'+randomBytes(6).toString('hex'),password=randomBytes(16).toString('hex');
  await page.goto('/#profile');await expect(page.locator('.net-status.live')).toBeVisible();
  await page.locator('.px-side .px-tabs button').last().click();await page.locator('input[autocomplete=username]').fill(username);await page.locator('input[type=password]').fill(password);await page.locator('.px-form button').last().click();
  await expect(page.locator('.px-profile h2')).toHaveText(username);
  const api=async()=>{const r=await page.request.get('/api/me');expect(r.status()).toBe(200);return r.json()};
  const fresh=(await api()).progress.trading;expect(fresh.cash).toBe(500);expect(fresh.revision).toBe(0);
  await page.evaluate(()=>location.hash='charts');
  await expect(page.getByTestId('trade-buy')).toBeVisible();await page.getByTestId('trade-amount').fill('50');await page.getByTestId('trade-review').click();
  const response=page.waitForResponse(r=>r.url().includes('/api/progress')&&r.request().method()==='POST');await page.getByTestId('trade-confirm').click();expect((await response).status()).toBe(200);
  await expect(page.getByTestId('trade-receipt')).toBeVisible();const filled=(await api()).progress.trading;expect(filled.revision).toBe(1);expect(filled.cash).toBe(450);expect(filled.positions).toHaveLength(1);
  await page.reload();await expect(page.locator('.net-status.live')).toBeVisible();expect((await api()).progress.trading).toEqual(filled);
  await page.evaluate(()=>location.hash='profile');await page.locator('.px-side .px-btn').click();await expect(page.locator('input[autocomplete=username]')).toBeVisible();expect((await api()).user).toBeNull();
  await page.evaluate(()=>location.hash='charts');await expect(page.getByTestId('trade-balance').first()).toContainText('500');
  await page.evaluate(()=>location.hash='profile');await page.locator('.px-side .px-tabs button').first().click();await page.locator('input[autocomplete=username]').fill(username);await page.locator('input[type=password]').fill(password);await page.locator('.px-form button').click();
  await expect(page.locator('.px-profile h2')).toHaveText(username);expect((await api()).progress.trading).toEqual(filled);
  expect(faults).toEqual([]);
});
