import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

test('package details reprices, restores URL selections and stays usable on mobile', async () => {
  const server = await createServer({ configFile: undefined, cacheDir: path.join('node_modules', '.vite-package-details-test'), logLevel: 'error', server: { host: '127.0.0.1', port: 49152 + process.pid % 10000 } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ channel: process.env.HOTEL_TEST_BROWSER ?? 'msedge', headless: true });
    const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
    context.setDefaultTimeout(90000);
    context.setDefaultNavigationTimeout(90000);
    await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::|\/))/, route => route.abort());
    const page = await context.newPage();
    const base = `http://127.0.0.1:${server.httpServer.address().port}/packages/deals/package-zanzibar`;
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.getByText('Total NGN', { exact: false }).waitFor();
    const before = await page.getByText('Total NGN', { exact: false }).innerText();
    const dates = await page.getByLabel('Departure').locator('option').allTextContents();
    const later = dates.find(date => date !== dates[0] && date >= new Date(Date.now() + 72 * 86400000).toISOString().slice(0, 10) && new Date(`${date}T00:00:00Z`).getUTCDay() === 6);
    assert.ok(later);
    await page.evaluate(async date => {
      const { samplePackageDeals } = await import('/src/data/packageDeals.ts');
      samplePackageDeals[0].schedule.exceptions.push({ id: 'test-rate', type: 'single-date', date, startDate: '', endDate: '', daysOfWeek: [], standardPrices: { twin: 1100000 }, earlyBirdPrices: { twin: 1000000 }, earlyBirdBookBy: '', closed: false, note: '' });
    }, later);
    await page.getByLabel('Departure').selectOption(later);
    assert.notEqual(await page.getByText('Total NGN', { exact: false }).innerText(), before);
    await page.getByRole('combobox', { name: 'Children', exact: true }).selectOption('1');
    await page.getByText('Every twin room needs 2 people.', { exact: false }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Continue to checkout' }).isDisabled(), true);
    await page.getByLabel('Triple share rooms').selectOption('1');
    await page.getByLabel('Twin share rooms').selectOption('0');
    await page.getByLabel('Adults in room 1').selectOption('2');
    await page.getByText('Total NGN', { exact: false }).waitFor();
    assert.match(await page.getByText('Places left to assign:', { exact: false }).innerText(), /Places left to assign: 0/);
    const selectedUrl = page.url();
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(await page.getByLabel('Child 1 age').inputValue(), '6');
    assert.equal(await page.getByLabel('Departure').inputValue(), later);
    const tab = await context.newPage();
    await tab.goto(selectedUrl, { waitUntil: 'domcontentloaded' });
    assert.equal(await tab.getByLabel('Child 1 age').inputValue(), '6');
    assert.equal(await tab.getByLabel('Triple share rooms').inputValue(), '1');
    await tab.close();
    await page.getByLabel('Child 1 age').fill('7');
    await page.goBack();
    await page.waitForFunction(() => document.querySelector('input[type=number]')?.value === '6');
    assert.equal(await page.getByLabel('Child 1 age').inputValue(), '6');
    const invalid = { departure: '2000-01-01', adults: '0', childAges: '3,4,5,6,7,8,9', rooms: 'invalid-1', alloc: 'invalid' };
    for (const [key, value] of Object.entries(invalid)) {
      const url = new URL(selectedUrl); url.searchParams.set(key, value); url.searchParams.set('price', '1'); url.searchParams.set('name', 'private');
      await page.goto(url.href, { waitUntil: 'domcontentloaded' });
      await page.locator('[aria-live="polite"]').getByText(/invalid|suggested|do not fit/i).waitFor();
      await page.waitForFunction(() => !new URLSearchParams(location.search).has('name'));
      const params = new URL(page.url()).searchParams;
      assert.notEqual(params.get(key), value, key);
      assert.equal(params.has('price'), false);
      assert.equal(params.has('name'), false);
    }
    const widths = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, page: document.documentElement.scrollWidth }));
    assert.equal(widths.viewport, 375);
    assert.ok(widths.page <= widths.viewport);
    await context.close();
  } finally { await browser?.close(); await server.close(); }
});

test('rapid package selection edits survive in the URL, fields and browser history', async () => {
  const server = await createServer({ configFile: undefined, cacheDir: path.join('node_modules', '.vite-package-details-test'), logLevel: 'error', server: { host: '127.0.0.1', port: 49152 + process.pid % 10000 } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ channel: process.env.HOTEL_TEST_BROWSER ?? 'msedge', headless: true });
    const context = await browser.newContext();
    context.setDefaultTimeout(90000);
    context.setDefaultNavigationTimeout(90000);
    await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::|\/))/, route => route.abort());
    const page = await context.newPage();
    const base = `http://127.0.0.1:${server.httpServer.address().port}/packages/deals/package-zanzibar`;
    for (let iteration = 0; iteration < 20; iteration++) {
      await page.goto(base, { waitUntil: 'domcontentloaded' });
      await page.getByLabel('Departure').waitFor();
      const dates = await page.getByLabel('Departure').locator('option').allTextContents();
      assert.ok(dates.length > 1);
      const departure = dates[1];
      await page.getByLabel('Departure').selectOption(departure);
      await page.getByRole('combobox', { name: 'Children', exact: true }).selectOption('1');
      await page.getByLabel('Triple share rooms').selectOption('1');
      await page.getByLabel('Twin share rooms').selectOption('0');
      await page.getByLabel('Adults in room 1').selectOption('2');
      const params = new URL(page.url()).searchParams;
      assert.equal(params.get('departure'), departure, `iteration ${iteration + 1}`);
      assert.equal(params.get('childAges'), '6');
      assert.equal(params.get('rooms'), 'triple-1');
      assert.equal(params.get('alloc'), 'a2c1');
      assert.equal(await page.getByLabel('Departure').inputValue(), departure);
      assert.equal(await page.getByLabel('Child 1 age').inputValue(), '6');
      assert.equal(await page.getByLabel('Triple share rooms').inputValue(), '1');
      assert.equal(await page.getByLabel('Adults in room 1').inputValue(), '2');
    }
    const selectedUrl = page.url();
    await page.goBack();
    await page.waitForFunction(() => new URLSearchParams(location.search).get('alloc') === 'a0c1');
    assert.equal(await page.getByLabel('Adults in room 1').inputValue(), '0');
    await page.goForward();
    await page.waitForFunction(() => new URLSearchParams(location.search).get('alloc') === 'a2c1');
    await page.getByLabel('Child 1 age').fill('121');
    assert.equal(new URL(page.url()).searchParams.get('childAges'), '121');
    assert.equal(await page.getByLabel('Child 1 age').inputValue(), '121');
    await page.getByText('Enter a valid age from 0 to 120 for each child.').waitFor();
    await page.goBack();
    await page.waitForFunction(() => new URLSearchParams(location.search).get('childAges') === '6');
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(page.url(), selectedUrl);
    const tab = await context.newPage();
    await tab.goto(selectedUrl, { waitUntil: 'domcontentloaded' });
    assert.equal(await tab.getByLabel('Departure').inputValue(), new URL(selectedUrl).searchParams.get('departure'));
    assert.equal(await tab.getByLabel('Child 1 age').inputValue(), '6');
    assert.equal(await tab.getByLabel('Triple share rooms').inputValue(), '1');
    assert.equal(await tab.getByLabel('Adults in room 1').inputValue(), '2');
    await context.close();
  } finally {
    await browser?.close();
    await server.close();
  }
});
