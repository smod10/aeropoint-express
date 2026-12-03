import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { payButton, paystackStubScript } from './paystackStub.mjs';

test('checkout restores selections and rejects stale or duplicate bookings', async () => {
  process.env.VITE_PAYSTACK_PUBLIC_KEY = 'pk_test_unit';
  const server = await createServer({ configFile: undefined, cacheDir: path.join('node_modules', '.vite-hotel-checkout-test'), logLevel: 'error', server: { host: '127.0.0.1', port: 49152 + process.pid % 10000 } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ channel: process.env.HOTEL_TEST_BROWSER ?? 'msedge', headless: true });
    const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
    await context.addInitScript(paystackStubScript);
    context.setDefaultNavigationTimeout(90000);
    await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::|\/))/, route => route.abort());
    const page = await context.newPage();
    const base = `http://127.0.0.1:${server.httpServer.address().port}/hotels/deals/hotel-london`;
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    const checkIn = await page.getByLabel('Check-in').inputValue();
    const end = new Date(`${checkIn}T00:00:00Z`);
    end.setUTCDate(end.getUTCDate() + 3);
    const checkOut = end.toISOString().slice(0, 10);
    await page.getByLabel('Check-out').fill(checkOut);
    await page.getByLabel('Children').selectOption('1');
    await page.getByRole('button', { name: 'Select Family room, room only' }).click();
    await page.getByRole('button', { name: 'Continue to checkout' }).click();
    await page.getByRole('heading', { name: 'Hotel deal checkout' }).waitFor();
    const checkoutUrl = page.url();

    const tab = await context.newPage();
    await tab.goto(checkoutUrl, { waitUntil: 'domcontentloaded' });
    await tab.getByRole('heading', { name: 'Hotel deal checkout' }).waitFor();
    assert.match(await tab.locator('main').first().innerText(), new RegExp(`${checkIn}.*${checkOut}.*3 nights`));
    assert.match(await tab.locator('main').first().innerText(), /2 adults.*1 children.*1 rooms/);
    assert.match(await tab.locator('main').first().innerText(), /Family room.*room only/);
    assert.ok(await tab.getByText('— free night', { exact: false }).count() > 0);
    await tab.getByLabel('Guest name').fill('Alex');
    await tab.getByLabel('Email').fill('alex@example.test');
    await tab.getByLabel('Phone').fill('123456');
    assert.ok(!tab.url().includes('Alex') && !tab.url().includes('example.test'));
    await tab.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(await tab.getByLabel('Guest name').inputValue(), '');
    assert.equal(await tab.getByLabel('Email').inputValue(), '');
    assert.equal(await tab.getByLabel('Phone').inputValue(), '');
    const dimensions = await tab.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
    assert.equal(dimensions.width, 375);
    assert.ok(dimensions.scroll <= dimensions.width);
    await tab.getByRole('link', { name: 'Change' }).click();
    assert.equal(await tab.getByLabel('Check-out').inputValue(), checkOut);
    assert.equal(await tab.getByLabel('Children').inputValue(), '1');
    assert.equal(await tab.getByRole('button', { name: 'Selected Family room, room only' }).getAttribute('aria-pressed'), 'true');
    await tab.close();

    const unsafe = new URL(checkoutUrl);
    unsafe.searchParams.set('price', '1');
    unsafe.searchParams.set('email', 'private@example.test');
    await page.goto(unsafe.href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !location.search.includes('price=') && !location.search.includes('email='));

    async function prepare() {
      await page.goto(checkoutUrl, { waitUntil: 'domcontentloaded' });
      await page.getByLabel('Guest name').fill('Alex');
      await page.getByLabel('Email').fill('alex@example.test');
      await page.getByLabel('Phone').fill('123456');
      await page.evaluate(() => {
        window.__bookingCalls = 0;
        const original = Math.random;
        Math.random = () => { window.__bookingCalls++; return original(); };
      });
    }

    await prepare();
    await page.evaluate(async () => {
      const { sampleHotelDeals } = await import('/src/data/hotelDeals.ts');
      sampleHotelDeals[0].roomTypes.find(room => room.id === 'family').defaultRoomsAvailablePerNight = 0;
    });
    await page.getByRole('button', payButton).click();
    await page.locator('[aria-live="polite"]').getByText('No rooms available on', { exact: false }).waitFor();
    assert.equal(await page.evaluate(() => window.__bookingCalls), 0);
    assert.equal(await page.getByRole('link', { name: 'Change' }).count(), 1);
    assert.ok(page.url().includes('/checkout?'));

    await prepare();
    await page.evaluate(async () => {
      const { sampleHotelDeals } = await import('/src/data/hotelDeals.ts');
      sampleHotelDeals[0].schedule.defaultRates.find(rate => rate.roomTypeId === 'family' && rate.occupancy === 'double').price += 1;
    });
    await page.getByRole('button', payButton).click();
    await page.getByText('The price has changed. Please review your selection before booking.').waitFor();
    assert.equal(await page.evaluate(() => window.__bookingCalls), 0);

    await prepare();
    await page.evaluate(() => {
      const url = new URL(location.href);
      url.searchParams.set('adults', '3');
      history.replaceState(history.state, '', url);
    });
    await page.getByRole('button', payButton).click();
    await page.getByText('Your selection has changed. Please review it before booking.').waitFor();
    assert.equal(await page.evaluate(() => window.__bookingCalls), 0);
    assert.match(await page.getByRole('link', { name: 'Change' }).getAttribute('href'), /adults=3/);

    for (const kind of ['capacity', 'availability']) {
      await prepare();
      await page.evaluate(() => {
        window.__configurationLogs = [];
        const original = console.error;
        console.error = (...args) => { window.__configurationLogs.push(args); original(...args); };
      });
      await page.evaluate(async kind => {
        const { sampleHotelDeals } = await import('/src/data/hotelDeals.ts');
        const room = sampleHotelDeals[0].roomTypes.find(item => item.id === 'family');
        if (kind === 'capacity') delete room.maxGuests;
        else delete room.defaultRoomsAvailablePerNight;
      }, kind);
      await page.getByRole('button', payButton).click();
      await page.getByText("This offer isn't available for your dates.").waitFor();
      assert.equal(await page.evaluate(() => window.__bookingCalls), 0);
      const logged = await page.evaluate(() => window.__configurationLogs.map(args => args[1]?.reason?.message));
      assert.ok(logged.some(message => kind === 'capacity' ? message?.includes('maximum number of guests') : message?.includes('Room availability is not set')));
      assert.doesNotMatch(await page.locator('main').first().innerText(), /has not been set|availability is not set/);
      await page.goto(base, { waitUntil: 'domcontentloaded' });
      await page.evaluate(async kind => {
        const { sampleHotelDeals } = await import('/src/data/hotelDeals.ts');
        sampleHotelDeals[0].roomTypes.forEach(room => {
          if (kind === 'capacity') delete room.maxGuests;
          else delete room.defaultRoomsAvailablePerNight;
        });
      }, kind);
      await page.getByLabel('Adults').selectOption('1');
      await page.getByText("This offer isn't available for your dates.").waitFor();
      assert.doesNotMatch(await page.locator('main').first().innerText(), /has not been set|availability is not set/);
    }

    await page.goto(`${base}/checkout`, { waitUntil: 'domcontentloaded' });
    await page.getByText('Some selection details were invalid or missing and have been reset.').waitFor();
    assert.equal(await page.getByRole('button', payButton).count(), 0);
    assert.equal(await page.getByRole('link', { name: 'Change' }).count(), 1);

    await prepare();
    const request = '<img src=x onerror=alert(1)> Quiet room, please.';
    const beforeTotal = Number((await page.locator('main').first().innerText()).match(/Total:\s*₦\s*([\d,]+)/)[1].replaceAll(',', ''));
    await page.getByLabel('Coupon code').fill('STAY10000');
    await page.getByRole('button', { name: 'Apply coupon' }).click();
    assert.match(await page.locator('main').first().innerText(), new RegExp(`Total:\\s*₦\\s*${(beforeTotal - 10000).toLocaleString('en-NG')}`));
    await page.getByLabel('Special requests (optional)').fill(request);
    assert.equal(await page.getByLabel('Special requests (optional)').getAttribute('maxlength'), '500');
    assert.ok(!page.url().includes('Quiet'));
    const doubleSubmit = await page.evaluate(async () => {
      const { findHotelDemoBooking } = await import('/src/data/hotelDealBookings.ts');
      const originalNow = Date.now;
      const originalRandom = Math.random;
      const timestamp = 1234567890123;
      let calls = 0;
      Date.now = () => timestamp;
      Math.random = () => ++calls === 1 ? 0.1 : 0.2;
      const button = [...document.querySelectorAll('button')].find(item => item.textContent.startsWith('Pay '));
      button.click();
      button.click();
      Date.now = originalNow;
      Math.random = originalRandom;
      const first = `HD-${timestamp}-${(0.1).toString(36).slice(2, 6)}`;
      const second = `HD-${timestamp}-${(0.2).toString(36).slice(2, 6)}`;
      return { calls, first, firstExists: !!findHotelDemoBooking(first), secondExists: !!findHotelDemoBooking(second), specialRequests: findHotelDemoBooking(first)?.specialRequests };
    });
    assert.equal(doubleSubmit.firstExists, true);
    assert.equal(doubleSubmit.secondExists, false);
    assert.equal(doubleSubmit.specialRequests, request);
    await page.getByRole('heading', { name: 'Pending confirmation' }).waitFor();
    assert.match(await page.locator('main').first().innerText(), new RegExp(`Total:\\s*₦\\s*${(beforeTotal - 10000).toLocaleString('en-NG')}`));
    await page.getByText(`Booking reference: ${doubleSubmit.first}`).waitFor();
    await page.getByText('Status: Pending confirmation').waitFor();
    await context.close();
  } finally {
    await browser?.close();
    await server.close();
  }
});
