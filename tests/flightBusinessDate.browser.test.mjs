import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

test('flight search uses the Lagos sales date at midnight, not the UTC date', async () => {
  const server = await createServer({ configFile: undefined, cacheDir: path.join('node_modules', '.vite-flight-date-test'), logLevel: 'error', server: { host: '127.0.0.1', port: 49152 + process.pid % 10000 } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ channel: process.env.HOTEL_TEST_BROWSER ?? 'msedge', headless: true });
    for (const time of ['22:59', '23:00', '23:30']) {
      const context = await browser.newContext({ timezoneId: 'UTC' });
      context.setDefaultTimeout(90000);
      context.setDefaultNavigationTimeout(90000);
      await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::|\/))/, route => route.abort());
      const page = await context.newPage();
      await page.clock.install({ time: new Date(`2026-06-10T${time}:00Z`) });
      await page.addInitScript(() => {
        history.replaceState({ usr: { tripType: 'One-way', departDate: '2026-06-20', passengers: { adults: 1, children: 0, infants: 0 } }, key: 'flight-test', idx: 0 }, '', location.href);
      });
      await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/flights/search`, { waitUntil: 'domcontentloaded' });
      await page.getByText('Special offer', { exact: true }).first().waitFor();
      assert.equal(await page.getByText('Special offer', { exact: true }).count(), 2, time);
      await context.close();
    }
  } finally {
    await browser?.close();
    await server.close();
  }
});
