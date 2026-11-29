import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

test('hotel landing, search filters, homepage and legacy links use deal flow', async () => {
  const server = await createServer({ configFile: undefined, cacheDir: path.join('node_modules', '.vite-hotel-conversion-test'), logLevel: 'error', server: { host: '127.0.0.1', port: 49152 + process.pid % 10000 } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ channel: process.env.HOTEL_TEST_BROWSER ?? 'msedge', headless: true });
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    context.setDefaultNavigationTimeout(90000);
    await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::|\/))/, route => route.abort());
    const page = await context.newPage();
    const base = `http://127.0.0.1:${server.httpServer.address().port}`;
    await page.goto(`${base}/hotels`, { waitUntil: 'domcontentloaded' });
    assert.match(await page.getByRole('link', { name: /Mayfair City Hotel/ }).getAttribute('href'), /^\/hotels\/deals\/hotel-london\?/);
    assert.equal(await page.getByText('The Ritz London').count(), 0);
    assert.equal(await page.getByText(/Highly-rated|reviews|star rating/i).count(), 0);
    const dates = await page.evaluate(async () => {
      const { dayOffset } = await import('/src/data/hotelDeals.ts');
      return [dayOffset(5), dayOffset(6)];
    });
    await page.getByLabel('Check-in').fill(dates[0]);
    await page.getByLabel('Check-out').fill(dates[1]);
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await page.getByText('Hotel results · 9 special offers').waitFor();
    assert.equal(await page.getByText(/Star Rating|Property Type|Top Rated|reviews/i).count(), 0);
    const names = () => page.getByRole('main', { name: 'Hotel results' }).locator('h3').allTextContents();
    const ascending = await names();
    await page.getByLabel('Sort by').selectOption('price-high');
    assert.deepEqual(await names(), [...ascending].reverse());
    await page.getByLabel('Sort by').selectOption('name');
    const alphabetical = await names();
    assert.deepEqual(alphabetical, [...alphabetical].sort((a, b) => a.localeCompare(b)));
    await page.getByLabel('Maximum price (NGN)').fill('150000');
    assert.equal(await page.getByRole('heading', { name: 'Paddington Garden House' }).count(), 1);
    assert.equal(await page.getByRole('heading', { name: 'Mayfair City Hotel' }).count(), 0);
    await page.getByLabel('Maximum price (NGN)').fill('');
    await page.getByLabel('Pool', { exact: true }).check();
    assert.equal(await page.getByRole('heading', { name: 'Azure Coast House' }).count(), 1);
    assert.equal((await names()).length, 1);
    await page.getByLabel('Pool', { exact: true }).uncheck();
    await page.evaluate(async () => {
      const { sampleHotelDeals } = await import('/src/data/hotelDeals.ts');
      sampleHotelDeals.find(deal => deal.id === 'hotel-london').currency = 'USD';
    });
    await page.getByLabel('Sort by').selectOption('price-high');
    assert.equal(await page.getByLabel('Sort by').inputValue(), 'name');
    assert.equal(await page.getByLabel('Maximum price (selected currency)').isDisabled(), true);
    await page.getByLabel('Currency', { exact: true }).selectOption('USD');
    assert.deepEqual(await names(), ['Mayfair City Hotel']);
    assert.equal(await page.getByLabel('Maximum price (USD)').isEnabled(), true);
    await page.evaluate(async () => {
      const { sampleHotelDeals } = await import('/src/data/hotelDeals.ts');
      sampleHotelDeals.find(deal => deal.id === 'hotel-london').currency = 'NGN';
    });
    await page.getByLabel('Currency', { exact: true }).selectOption('all');
    await page.evaluate(async () => {
      const { sampleHotelDeals } = await import('/src/data/hotelDeals.ts');
      sampleHotelDeals.find(deal => deal.id === 'seed-hotel-paris').status = 'Paused';
      sampleHotelDeals.find(deal => deal.id === 'seed-hotel-new-york').salesEndDate = '2000-01-01';
    });
    await page.getByLabel('Sort by').selectOption('price-low');
    assert.equal(await page.getByRole('heading', { name: 'Seine Lantern House' }).count(), 0);
    assert.equal(await page.getByRole('heading', { name: 'Midtown Terrace House' }).count(), 0);
    assert.equal(await page.getByRole('heading', { name: 'Garden Terrace House' }).count(), 0);
    await page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Mayfair City Hotel' }) }).getByRole('button', { name: 'Book Now' }).click();
    await page.getByRole('heading', { name: 'Mayfair City Hotel' }).waitFor();
    assert.match(page.url(), /\/hotels\/deals\/hotel-london\?/);
    assert.equal(await page.getByText(/reviews|star rating/i).count(), 0);

    for (const [id, deal] of [['1', 'hotel-london'], ['2', 'seed-hotel-paddington'], ['3', 'seed-hotel-strand']]) {
      await page.goto(`${base}/hotels/details?id=${id}`, { waitUntil: 'domcontentloaded' });
      await page.waitForURL(new RegExp(`/hotels/deals/${deal}\\?`));
    }
    await page.goto(`${base}/hotels/details`, { waitUntil: 'domcontentloaded' });
    await page.getByText('Choose your dates and guests to find a hotel.').waitFor();
    assert.match(page.url(), /\/hotels\/search$/);
    await page.goto(`${base}/hotels/details/999`, { waitUntil: 'domcontentloaded' });
    await page.getByText('This hotel could not be found. Please search for another stay.').waitFor();
    await page.evaluate(() => {
      history.pushState({ usr: { hotel: { id: 2 } }, key: 'legacy', idx: 1 }, '', '/hotels/details');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await page.waitForURL(/\/hotels\/deals\/seed-hotel-paddington\?/);
    await page.goto(`${base}/hotels/checkout`, { waitUntil: 'domcontentloaded' });
    await page.getByText('Choose your dates and guests to find a hotel.').waitFor();
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.getByRole('group', { name: 'Choose featured offers' }).getByRole('button', { name: 'Hotels' }).click();
    assert.match(await page.getByRole('link', { name: 'View Mayfair City Hotel offer' }).getAttribute('href'), /^\/hotels\/deals\/hotel-london\?/);
    assert.equal(await page.getByRole('link', { name: 'View The Ritz London offer' }).count(), 0);
    await context.close();
  } finally {
    await browser?.close();
    await server.close();
  }
});
