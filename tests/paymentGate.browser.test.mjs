import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { payButton, paystackStubScript } from './paystackStub.mjs';

async function withCheckout(key, run) {
  if (key === undefined) delete process.env.VITE_PAYSTACK_PUBLIC_KEY; else process.env.VITE_PAYSTACK_PUBLIC_KEY = key;
  const server = await createServer({ configFile: undefined, envFile: false, cacheDir: path.join('node_modules', `.vite-payment-gate-${String(key)}`), logLevel: 'error', server: { host: '127.0.0.1', port: 49152 + (process.pid + Math.floor(Math.random() * 1000)) % 10000 } });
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
    const search = new URLSearchParams({ adults: '1', children: '0', infants: '0', depart: departure, deal: 'deal-london-direct-1' });
    await page.goto(`${base}/flights/checkout?${search}`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Flight deal checkout' }).waitFor();
    await run(page);
  } finally { await browser?.close(); await server.close(); }
}

for (const [label, key] of [['missing', undefined], ['live', 'pk_live_abc']]) {
  test(`pay button is disabled with a ${label} Paystack key`, async () => {
    await withCheckout(key, async page => {
      assert.equal(await page.getByRole('button', payButton).isDisabled(), true);
      await page.getByText('Payments are not enabled yet.').waitFor();
      assert.equal(await page.getByText('Test mode: no real money is taken').count(), 0);
    });
  });
}

test('test key pays the full flight total once, even on double click', async () => {
  await withCheckout('pk_test_abc', async page => {
    await page.getByText('Test mode: no real money is taken').waitFor();
    const total = Number((await page.locator('main').last().innerText()).match(/Total: NGN ([\d,]+)/)[1].replaceAll(',', ''));
    await page.getByLabel('Adult 1 first & middle name').fill('Ada');
    await page.getByLabel('Adult 1 surname').fill('Test');
    await page.getByLabel('Adult 1 date of birth').fill('1990-01-01');
    await page.getByLabel('Contact email').fill('ada@example.com');
    await page.getByLabel('Contact phone').fill('123456');
    await page.evaluate(() => { const button = [...document.querySelectorAll('button')].find(item => item.textContent.startsWith('Pay ')); button.click(); button.click(); });
    await page.getByRole('heading', { name: 'Your deal booking is received' }).waitFor();
    const calls = await page.evaluate(() => window.__paystackCalls);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].amount, total * 100);
    assert.match(await page.locator('main').last().innerText(), /Paystack reference: T1-/);
    assert.match(await page.locator('main').last().innerText(), /Pending ticketing/);
  });
});