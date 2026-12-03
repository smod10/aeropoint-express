import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { payButton, paystackStubScript } from './paystackStub.mjs';

test('flight deal checkout preserves group and price across search, refresh and a new tab', async () => {
  process.env.VITE_PAYSTACK_PUBLIC_KEY = 'pk_test_unit';
  const server = await createServer({ configFile: undefined, cacheDir: path.join('node_modules', '.vite-flight-checkout-test'), logLevel: 'error', server: { host: '127.0.0.1', port: 49152 + process.pid % 10000 } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ channel: process.env.HOTEL_TEST_BROWSER ?? 'msedge', headless: true });
    const context = await browser.newContext();
    await context.addInitScript(paystackStubScript);
    context.setDefaultTimeout(90000);
    context.setDefaultNavigationTimeout(90000);
    await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::|\/))/, route => route.abort());
    const page = await context.newPage();
    const base = `http://127.0.0.1:${server.httpServer.address().port}`;
    await page.goto(`${base}/flights`, { waitUntil: 'domcontentloaded' });
    const departure = await page.evaluate(async () => {
      const { lagosToday, offsetDate } = await import('/src/seeds/dealSeeds.ts');
      return offsetDate(lagosToday(), 10);
    });
    const search = new URLSearchParams({ from: 'LOS', to: 'LHR', depart: departure, adults: '1', children: '1', infants: '1', deal: 'deal-london-direct-1' });
    await page.goto(`${base}/flights/search?${search}`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('dialog').getByRole('button', { name: 'Continue to Book' }).click();
    await page.getByRole('heading', { name: 'Flight deal checkout' }).waitFor();
    const url = page.url();
    assert.deepEqual([...new URL(url).searchParams.keys()].sort(), ['adults', 'children', 'deal', 'depart', 'infants'].sort());
    const main = page.locator('main').last();
    assert.match(await main.innerText(), /Adult × 1: base fare NGN 520,000 \+ taxes NGN 135,000/);
    assert.match(await main.innerText(), /Child × 1: base fare NGN 410,000 \+ taxes NGN 105,000/);
    assert.match(await main.innerText(), /Infant × 1: base fare NGN 85,000 \+ taxes NGN 30,000/);
    assert.match(await main.innerText(), /Total: NGN 1,285,000/);
    await page.getByLabel('Coupon code').fill('NOTAVALIDCODE');
    await page.getByRole('button', { name: 'Apply coupon' }).click();
    assert.match(await page.getByRole('alert').innerText(), /not found/i);
    assert.match(await main.innerText(), /Total: NGN 1,285,000/);
    const tab = await context.newPage();
    await tab.goto(url, { waitUntil: 'domcontentloaded' });
    await tab.getByRole('heading', { name: 'Flight deal checkout' }).waitFor();
    assert.match(await tab.locator('main').last().innerText(), /Total: NGN 1,285,000/);
    await tab.reload({ waitUntil: 'domcontentloaded' });
    assert.match(await tab.locator('main').last().innerText(), /Total: NGN 1,285,000/);
    const year = Number(departure.slice(0, 4));
    for (const [label, name, birth] of [['Adult 1', 'Ada', `${year - 20}-01-01`], ['Child 1', 'Tomi', `${year - 5}-01-01`], ['Infant 1', 'Seyi', departure]]) {
      await tab.getByLabel(`${label} first & middle name`).fill(name);
      await tab.getByLabel(`${label} surname`).fill('Test');
      await tab.getByLabel(`${label} date of birth`).fill(birth);
    }
    await tab.getByLabel('Contact email').fill('ada@example.com');
    await tab.getByLabel('Contact phone').fill('123456');
    await tab.getByLabel('Coupon code').fill('welcome5');
    await tab.getByRole('button', { name: 'Apply coupon' }).click();
    assert.match(await tab.locator('main').last().innerText(), /Total: NGN 1,260,000/);
    await tab.getByRole('button', { name: 'Remove coupon' }).click();
    assert.match(await tab.locator('main').last().innerText(), /Total: NGN 1,285,000/);
    await tab.getByLabel('Coupon code').fill('WELCOME5');
    await tab.getByRole('button', { name: 'Apply coupon' }).click();
    assert.ok(!tab.url().includes('Ada') && !tab.url().includes('example.com'));
    await tab.getByText('Test mode: no real money is taken').waitFor();
    await tab.evaluate(async () => {
      const { loadCoupons, saveCoupon } = await import('/src/services/couponStore.ts');
      const coupon = loadCoupons(localStorage).find(item => item.code === 'WELCOME5');
      saveCoupon(localStorage, { ...coupon, status: 'Paused' });
    });
    await tab.getByRole('button', payButton).click();
    assert.ok(await tab.getByText('This coupon is not active.').count());
    await tab.evaluate(async () => {
      const { loadCoupons, saveCoupon } = await import('/src/services/couponStore.ts');
      const coupon = loadCoupons(localStorage).find(item => item.code === 'WELCOME5');
      saveCoupon(localStorage, { ...coupon, status: 'Active' });
    });
    await tab.getByRole('button', { name: 'Apply coupon' }).click();
    await tab.getByRole('button', payButton).click();
    await tab.getByRole('heading', { name: 'Your deal booking is received' }).waitFor();
    assert.match(await tab.locator('main').last().innerText(), /Total: NGN 1,260,000/);
    await tab.goto(url, { waitUntil: 'domcontentloaded' });
    await tab.getByLabel('Contact email').fill('ada@example.com');
    await tab.getByLabel('Coupon code').fill('WELCOME5');
    await tab.getByRole('button', { name: 'Apply coupon' }).click();
    assert.match(await tab.getByRole('alert').innerText(), /first booking/);
    const tooManyInfants = new URL(url); tooManyInfants.searchParams.set('infants', '2');
    await tab.goto(tooManyInfants.href, { waitUntil: 'domcontentloaded' });
    await tab.getByRole('alert').getByText('Each infant needs an adult.').waitFor();
    const seats = new URL(url); seats.searchParams.set('adults', '10'); seats.searchParams.set('children', '10'); seats.searchParams.set('infants', '0');
    await tab.goto(seats.href, { waitUntil: 'domcontentloaded' });
    await tab.getByRole('alert').getByText('Not enough seats are available for this group.').waitFor();
    await tab.goto(`${base}/flights/checkout`, { waitUntil: 'domcontentloaded' });
    await tab.getByRole('button', { name: 'Continue to Next Step' }).click();
    await tab.getByRole('button', { name: 'Continue to Next Step' }).click();
    assert.equal(await tab.getByText(/promo code|coupon/i).count(), 0);
    assert.match(await tab.locator('aside').innerText(), /₦535,000/);
    await context.close();
  } finally { await browser?.close(); await server.close(); }
});
