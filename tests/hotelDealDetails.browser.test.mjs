import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

test('hotel deal details supports editable, URL-backed selection', async () => {
  const server = await createServer({ configFile: undefined, cacheDir: path.join('node_modules', '.vite-hotel-details-test'), logLevel: 'error', server: { host: '127.0.0.1', port: 49152 + process.pid % 10000 } });
  let browser;
  try {
    await server.listen();
    const port = server.httpServer.address().port;
    browser = await chromium.launch({ channel: process.env.HOTEL_TEST_BROWSER ?? 'msedge', headless: true });
    const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
    context.setDefaultTimeout(90000);
    context.setDefaultNavigationTimeout(90000);
    await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::|\/))/, route => route.abort());
    const page = await context.newPage();
    const base = `http://127.0.0.1:${port}/hotels/deals/hotel-london`;
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    const checkIn = await page.getByLabel('Check-in').inputValue();
    const end = new Date(`${checkIn}T00:00:00Z`);
    end.setUTCDate(end.getUTCDate() + 3);
    const checkOut = end.toISOString().slice(0, 10);
    const before = await page.locator('article').first().innerText();
    await page.getByLabel('Check-out').fill(checkOut);
    await page.getByText('— free night', { exact: false }).first().waitFor();
    assert.notEqual(await page.locator('article').first().innerText(), before);
    assert.equal(new URL(page.url()).searchParams.get('checkOut'), checkOut);

    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(await page.getByLabel('Check-out').inputValue(), checkOut);
    const newTab = await context.newPage();
    await newTab.goto(page.url(), { waitUntil: 'domcontentloaded' });
    assert.equal(await newTab.getByLabel('Check-out').inputValue(), checkOut);
    await newTab.close();
    await page.getByLabel('Children').selectOption('1');
    await page.goBack();
    await page.waitForFunction(() => document.querySelectorAll('select')[1]?.value === '0');
    assert.equal(await page.getByLabel('Children').inputValue(), '0');

    await page.getByLabel('Adults').selectOption('4');
    await page.getByText('Standard room: The selected rooms cannot accommodate 4 guests.').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Continue to checkout' }).isDisabled(), true);
    await page.getByRole('button', { name: 'Select Family room, room only' }).click();
    assert.equal(await page.getByRole('button', { name: 'Continue to checkout' }).isEnabled(), true);
    assert.equal(new URL(page.url()).searchParams.get('roomType'), 'family');
    await page.getByRole('button', { name: 'Continue to checkout' }).click();
    await page.getByRole('heading', { name: 'Hotel deal checkout' }).waitFor();
    assert.equal(new URL(page.url()).searchParams.get('roomType'), 'family');
    await page.goBack();
    await page.getByLabel('Check-out').waitFor();
    assert.equal(await page.getByLabel('Check-out').inputValue(), checkOut);
    assert.equal(new URL(page.url()).searchParams.get('roomType'), 'family');

    const invalid = { checkIn: 'invalid', checkOut: 'invalid', adults: '11', children: '7', rooms: '0', roomType: 'unknown', mealPlan: 'unknown' };
    for (const [key, value] of Object.entries(invalid)) {
      const url = new URL(base);
      for (const [name, entry] of Object.entries({ checkIn, checkOut, adults: '2', children: '0', rooms: '1', roomType: 'standard', mealPlan: 'room-only' })) url.searchParams.set(name, entry);
      url.searchParams.set(key, value);
      url.searchParams.set('price', '1');
      url.searchParams.set('name', 'private');
      await page.goto(url.href, { waitUntil: 'domcontentloaded' });
      await page.getByText('Some selection details were invalid or missing and have been reset.').waitFor();
      assert.notEqual(new URL(page.url()).searchParams.get(key), value, key);
      assert.equal(new URL(page.url()).searchParams.has('price'), false);
      assert.equal(new URL(page.url()).searchParams.has('name'), false);
    }

    const viewport = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
      panel: document.querySelector('section.rounded-xl').getBoundingClientRect().width,
    }));
    assert.equal(viewport.width, 375);
    assert.ok(viewport.scrollWidth <= viewport.width);
    assert.ok(viewport.panel <= viewport.width);
    await context.close();
  } finally {
    await browser?.close();
    await server.close();
  }
});

test('rapid hotel selection edits survive in the URL, fields and browser history', async () => {
  const server = await createServer({ configFile: undefined, cacheDir: path.join('node_modules', '.vite-hotel-details-test'), logLevel: 'error', server: { host: '127.0.0.1', port: 49152 + process.pid % 10000 } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ channel: process.env.HOTEL_TEST_BROWSER ?? 'msedge', headless: true });
    const context = await browser.newContext();
    context.setDefaultTimeout(90000);
    context.setDefaultNavigationTimeout(90000);
    await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::|\/))/, route => route.abort());
    const page = await context.newPage();
    const base = `http://127.0.0.1:${server.httpServer.address().port}/hotels/deals/hotel-london`;
    for (let iteration = 0; iteration < 20; iteration++) {
      await page.goto(base, { waitUntil: 'domcontentloaded' });
      const checkIn = await page.getByLabel('Check-in').inputValue();
      const end = new Date(`${checkIn}T00:00:00Z`);
      end.setUTCDate(end.getUTCDate() + 3);
      const checkOut = end.toISOString().slice(0, 10);
      await page.getByLabel('Check-out').fill(checkOut);
      await page.getByLabel('Children').selectOption('1');
      await page.getByRole('button', { name: 'Select Family room, room only' }).click();
      const params = new URL(page.url()).searchParams;
      assert.equal(params.get('checkOut'), checkOut, `iteration ${iteration + 1}`);
      assert.equal(params.get('children'), '1');
      assert.equal(params.get('roomType'), 'family');
      assert.equal(await page.getByLabel('Check-out').inputValue(), checkOut);
      assert.equal(await page.getByLabel('Children').inputValue(), '1');
      assert.equal(await page.getByRole('button', { name: 'Selected Family room, room only' }).getAttribute('aria-pressed'), 'true');
    }
    const selectedUrl = page.url();
    await page.goBack();
    await page.getByRole('button', { name: 'Selected Standard room, room only' }).waitFor();
    assert.equal(new URL(page.url()).searchParams.get('children'), '1');
    await page.goForward();
    await page.getByRole('button', { name: 'Selected Family room, room only' }).waitFor();
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(page.url(), selectedUrl);
    const tab = await context.newPage();
    await tab.goto(selectedUrl, { waitUntil: 'domcontentloaded' });
    assert.equal(await tab.getByLabel('Check-out').inputValue(), new URL(selectedUrl).searchParams.get('checkOut'));
    assert.equal(await tab.getByLabel('Children').inputValue(), '1');
    assert.equal(await tab.getByRole('button', { name: 'Selected Family room, room only' }).getAttribute('aria-pressed'), 'true');
    await context.close();
  } finally {
    await browser?.close();
    await server.close();
  }
});

test('specific rule messages are announced and checkout is blocked', async () => {
  const server = await createServer({ configFile: undefined, cacheDir: path.join('node_modules', '.vite-hotel-details-test'), logLevel: 'error', server: { host: '127.0.0.1', port: 49152 + process.pid % 10000 } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ channel: process.env.HOTEL_TEST_BROWSER ?? 'msedge', headless: true });
    const page = await browser.newPage();
    page.setDefaultTimeout(90000);
    page.setDefaultNavigationTimeout(90000);
    await page.route(/^https?:\/\/(?!127\.0\.0\.1(?::|\/))/, route => route.abort());
    const base = `http://127.0.0.1:${server.httpServer.address().port}/hotels/deals/hotel-london`;
    const cases = [
      ['sales', 'This offer is not available to book on this date.'],
      ['advance', 'Book at least 3 days before check-in.'],
      ['dates', 'Check-in must be between'],
      ['weekday', 'No check-in days are available for this offer.'],
      ['min', 'This offer requires at least 2 nights.'],
      ['max', 'This offer allows at most 1 night.'],
      ['blackout', 'this date is closed to bookings.'],
      ['rooms', 'No rooms available on'],
      ['capacity', 'cannot accommodate'],
    ];
    for (const [kind, expected] of cases) {
      await page.goto(base, { waitUntil: 'domcontentloaded' });
      const date = await page.getByLabel('Check-in').inputValue();
      await page.evaluate(async ({ kind, date }) => {
        const { sampleHotelDeals } = await import('/src/data/hotelDeals.ts');
        const deal = sampleHotelDeals[0];
        if (kind === 'sales') deal.salesStartDate = '2099-01-01';
        if (kind === 'advance') deal.stayRules.bookAtLeastDaysInAdvance = 3;
        if (kind === 'dates') deal.stayRules.validCheckInEndDate = '2000-01-01';
        if (kind === 'weekday') deal.stayRules.allowedCheckInWeekdays = [];
        if (kind === 'min') deal.stayRules.minimumNights = 2;
        if (kind === 'max') deal.stayRules.maximumNights = 1;
        if (kind === 'blackout') deal.schedule.exceptions.push({ id: 'test', type: 'single-date', date, startDate: '', endDate: '', daysOfWeek: [], roomTypeIds: null, rates: [], closed: true, note: '' });
        if (kind === 'rooms') deal.roomTypes.forEach(room => { room.defaultRoomsAvailablePerNight = 0; });
        if (kind === 'capacity') deal.roomTypes.forEach(room => { room.maxGuests = 1; });
      }, { kind, date });
      if (kind === 'max') {
        const end = new Date(`${date}T00:00:00Z`);
        end.setUTCDate(end.getUTCDate() + 2);
        await page.getByLabel('Check-out').fill(end.toISOString().slice(0, 10));
      } else if (kind === 'capacity') {
        await page.getByLabel('Adults').selectOption('1');
        await page.getByLabel('Adults').selectOption('2');
      } else {
        await page.getByLabel('Adults').selectOption('1');
      }
      await page.locator('[aria-live="polite"]').getByText(expected, { exact: false }).waitFor();
      assert.equal(await page.getByRole('button', { name: 'Continue to checkout' }).isDisabled(), true, kind);
    }
  } finally {
    await browser?.close();
    await server.close();
  }
});
