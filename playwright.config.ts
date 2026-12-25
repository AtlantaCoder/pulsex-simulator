import {defineConfig} from '@playwright/test';
const baseURL=process.env.PLAYWRIGHT_BASE_URL || process.env.BASE_URL || 'http://localhost:4000';
export default defineConfig({testDir:'tests/e2e',timeout:60000,workers:1,fullyParallel:false,retries:0,
  reporter:[['list'],['json',{outputFile:'test-results/e2e.json'}]],
  use:{baseURL,viewport:{width:1366,height:768},browserName:'chromium',launchOptions:{executablePath:process.env.CHROMIUM_PATH||undefined},screenshot:'only-on-failure',trace:'retain-on-failure',actionTimeout:7000},
  expect:{timeout:6000}});
