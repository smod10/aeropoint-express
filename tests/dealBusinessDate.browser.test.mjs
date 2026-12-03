import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { payButton, paystackStubScript } from './paystackStub.mjs';

test('hotel and package booking dates use Lagos across browser time zones and midnight', async () => {
  process.env.VITE_PAYSTACK_PUBLIC_KEY = 'pk_test_unit';
  const server = await createServer({ configFile: undefined, cacheDir: path.join('node_modules', '.vite-business-date-test'), logLevel: 'error', server: { host: '127.0.0.1', port: 49152 + process.pid % 10000 } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ channel: process.env.HOTEL_TEST_BROWSER ?? 'msedge', headless: true });
    const base = `http://127.0.0.1:${server.httpServer.address().port}`;
    for (const [time, today] of [['22:59', '2026-06-10'], ['23:00', '2026-06-11'], ['23:30', '2026-06-11']]) {
      let reference;
      for (const timezoneId of ['UTC', 'Europe/London', 'Africa/Lagos', 'America/New_York']) {
        const context = await browser.newContext({ timezoneId });
    await context.addInitScript(paystackStubScript);
        context.setDefaultTimeout(90000);
        context.setDefaultNavigationTimeout(90000);
        await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::|\/))/, route => route.abort());
        const page = await context.newPage();
        await page.clock.install({ time: new Date(`2026-06-10T${time}:00Z`) });
        await page.goto(`${base}/packages/deals/package-zanzibar`, { waitUntil: 'domcontentloaded' });
        await page.getByText('Total NGN', { exact: false }).waitFor();
        const departures = await page.getByLabel('Departure').locator('option').allTextContents();
        assert.ok(departures.length > 1);
        const checks = await page.evaluate(async () => {
          const { lagosToday, resolveDealSeeds } = await import('/src/seeds/dealSeeds.ts');
          const { availablePackageDepartures, quotePackageSelection } = await import('/src/utils/packageDealSelection.ts');
          const { matchHotelDeal } = await import('/src/utils/hotelDealSearch.ts');
          const { selectionInputError } = await import('/src/utils/hotelDealSelection.ts');
          const today = lagosToday();
          const { packages, hotels } = resolveDealSeeds('2026-06-10');
          const pkg = packages[0];
          pkg.schedule = { ...pkg.schedule, dateRangeStart: '2026-06-12', dateRangeEnd: '2026-06-13', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], exceptions: [] };
          pkg.bookingCutoffDays = 2;
          pkg.pricing.earlyBirdBookBy = '2026-06-10';
          const selection = { departure: '2026-06-13', adults: 2, children: [], rooms: [{ sharing: 'twin', adults: 2 }] };
          const quote = quotePackageSelection(pkg, selection, today);
          const hotel = hotels[0];
          hotel.stayRules.validCheckInStartDate = '2026-06-10';
          hotel.schedule.dateRangeStart = '2026-06-10';
          const stay = { destination: '', checkInDate: '2026-06-12', checkOutDate: '2026-06-13', adults: 2, children: 0, rooms: 1 };
          const hotelAvailable = matchHotelDeal(hotel, stay, today).length > 0;
          const pastError = selectionInputError({ checkIn: '2026-06-10', checkOut: '2026-06-11', adults: 2, children: 0, rooms: 1, roomType: 'standard', mealPlan: 'room-only' }, today);
          pkg.salesStartDate = '2026-06-11';
          hotel.salesStartDate = '2026-06-11';
          return {
            today, injected: lagosToday(new Date('2026-06-10T23:00:00Z')),
            cutoffDepartures: availablePackageDepartures({ ...pkg, salesStartDate: '2026-06-10' }, today),
            earlyBird: 'rooms' in quote && quote.rooms[0].earlyBird,
            hotelAvailable, pastError: Boolean(pastError),
            packageSalesOpen: availablePackageDepartures(pkg, today).length > 0,
            hotelSalesOpen: matchHotelDeal(hotel, { ...stay, checkInDate: '2026-06-13', checkOutDate: '2026-06-14' }, today).length > 0,
          };
        });
        await page.goto(`${base}/hotels/deals/hotel-london`, { waitUntil: 'domcontentloaded' });
        await page.getByLabel('Check-in').waitFor();
        const hotelMin = await page.getByLabel('Check-in').getAttribute('min');
        const checkIn = await page.getByLabel('Check-in').inputValue();
        const result = { departures, hotelMin, checkIn, checks };
        assert.equal(checks.today, today, `${time} ${timezoneId}`);
        assert.equal(checks.injected, '2026-06-11');
        assert.equal(hotelMin, today);
        assert.deepEqual(checks.cutoffDepartures, today === '2026-06-10' ? ['2026-06-12', '2026-06-13'] : ['2026-06-13']);
        assert.equal(checks.earlyBird, today === '2026-06-10');
        assert.equal(checks.hotelAvailable, today === '2026-06-10');
        assert.equal(checks.pastError, today === '2026-06-11');
        assert.equal(checks.packageSalesOpen, today === '2026-06-11');
        assert.equal(checks.hotelSalesOpen, today === '2026-06-11');
        if (reference) assert.deepEqual(result, reference, `${time} ${timezoneId}`);
        else reference = result;
        if (time === '22:59' && timezoneId === 'UTC') {
          assert.equal(checkIn, '2026-06-12');
          await page.getByRole('button', { name: 'Continue to checkout' }).click();
          await page.getByLabel('Guest name').fill('Alex');
          await page.getByLabel('Email').fill('alex@example.test');
          await page.getByLabel('Phone').fill('123456');
          await page.clock.setFixedTime(new Date('2026-06-10T23:00:00Z'));
          await page.getByRole('button', payButton).click();
          await page.getByText('Book at least 2 days before check-in.').waitFor();
          assert.match(page.url(), /\/checkout\?/);
        }
        await context.close();
      }
    }
  } finally {
    await browser?.close();
    await server.close();
  }
});
