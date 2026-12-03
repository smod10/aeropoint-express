import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { payButton, paystackStubScript } from './paystackStub.mjs';

test('package search and checkout preserve selections and reject stale or duplicate bookings', async () => {
  process.env.VITE_PAYSTACK_PUBLIC_KEY = 'pk_test_unit';
  const server = await createServer({ configFile: undefined, cacheDir: path.join('node_modules', '.vite-package-checkout-test'), logLevel: 'error', server: { host: '127.0.0.1', port: 49152 + process.pid % 10000 } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ channel: process.env.HOTEL_TEST_BROWSER ?? 'msedge', headless: true });
    const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
    await context.addInitScript(paystackStubScript);
    context.setDefaultTimeout(90000);
    context.setDefaultNavigationTimeout(90000);
    await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::|\/))/, route => route.abort());
    const page = await context.newPage();
    const base = `http://127.0.0.1:${server.httpServer.address().port}`;
    await page.goto(`${base}/packages`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Featured Tours' }).waitFor();
    assert.ok(await page.getByText('Zanzibar White Sands').count());
    const departure = await page.evaluate(async () => {
      const { samplePackageDeals } = await import('/src/data/packageDeals.ts');
      const { availablePackageDepartures } = await import('/src/utils/packageDealSelection.ts');
      const { lagosToday } = await import('/src/seeds/dealSeeds.ts');
      return availablePackageDepartures(samplePackageDeals.find(item => item.id === 'package-zanzibar'), lagosToday())[0];
    });
    assert.ok(departure);
    await page.getByLabel('Destination').selectOption('Zanzibar');
    await page.getByLabel('Departure date').fill(departure);
    await page.getByLabel('Travellers').selectOption('2');
    await page.getByRole('button', { name: 'Explore' }).click();
    assert.equal(new URL(page.url()).searchParams.get('departure'), departure);
    assert.equal(new URL(page.url()).searchParams.get('travellers'), '2');
    await page.getByRole('heading', { name: 'Zanzibar Island Discovery' }).waitFor();
    assert.ok(await page.getByText('Zanzibar White Sands').count());
    const card = page.locator('div.group').filter({ has: page.getByRole('heading', { name: 'Zanzibar Island Discovery' }) });
    assert.match(await card.innerText(), /Special offer/i);
    assert.match(await card.innerText(), /Per Person from.*Early-bird/i);
    await card.getByRole('link', { name: 'View Details' }).click();
    await page.getByRole('combobox', { name: 'Children', exact: true }).selectOption('1');
    await page.getByLabel('Triple share rooms').selectOption('1');
    await page.getByLabel('Twin share rooms').selectOption('0');
    await page.getByLabel('Adults in room 1').selectOption('2');
    await page.getByRole('button', { name: 'Continue to checkout' }).click();
    const checkoutUrl = page.url();
    const tab = await context.newPage();
    await tab.goto(checkoutUrl, { waitUntil: 'domcontentloaded' });
    await tab.getByRole('heading', { name: 'Package deal checkout' }).waitFor();
    assert.match(await tab.locator('main').last().innerText(), new RegExp(departure));
    assert.match(await tab.locator('main').last().innerText(), /Deposit due now.*Balance.*due/);
    assert.match(await tab.locator('main').last().innerText(), /triple: 2 adults.*child age 6/);
    await tab.getByRole('link', { name: 'Change' }).click();
    assert.equal(await tab.getByLabel('Departure').inputValue(), departure);
    assert.equal(await tab.getByLabel('Child 1 age').inputValue(), '6');
    await tab.close();

    await page.goto(`${base}/packages?destination=Zanzibar&departure=2000-01-01&travellers=2`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Featured Tours' }).waitFor();
    assert.equal(await page.getByRole('heading', { name: 'Zanzibar Island Discovery' }).count(), 0);
    assert.ok(await page.getByText('Zanzibar White Sands').count());

    async function prepare() {
      await page.evaluate(() => localStorage.removeItem('aeropoint-package-deals'));
      await page.goto(checkoutUrl, { waitUntil: 'domcontentloaded' });
      await page.getByLabel('Adult 1 name').fill('Ada');
      await page.getByLabel('Adult 2 name').fill('Tomi');
      await page.getByLabel('Child 1 name').fill('Seyi');
      await page.getByLabel('Email').fill('ada@example.com');
      await page.getByLabel('Phone').fill('123456');
    }
    for (const change of ['seats', 'price']) {
      await prepare();
      await page.evaluate(async change => {
        const { loadPackageDeals } = await import('/src/data/packageDeals.ts');
        const deal = structuredClone(loadPackageDeals().find(item => item.id === 'package-zanzibar'));
        if (change === 'seats') {
          deal.schedule.defaultSeats = 0;
          deal.schedule.exceptions.forEach(exception => { exception.seats = 0; });
        } else {
          for (const price of Object.values(deal.pricing.sharing)) {
            if (price.standard !== undefined) price.standard += 10000;
            if (price.earlyBird !== undefined) price.earlyBird += 10000;
          }
          deal.schedule.exceptions.forEach(exception => {
            for (const key of Object.keys(exception.standardPrices)) exception.standardPrices[key] += 10000;
            for (const key of Object.keys(exception.earlyBirdPrices)) exception.earlyBirdPrices[key] += 10000;
          });
        }
        localStorage.setItem('aeropoint-package-deals', JSON.stringify({ records: [deal], deletedSeedIds: [] }));
      }, change);
      await page.getByRole('button', payButton).click();
      await page.getByText(change === 'seats' ? /departure is no longer available/ : /price or trip details have changed/).waitFor();
      assert.ok(page.url().includes('/checkout?'));
    }
    await prepare();
    await page.evaluate(() => { const url = new URL(location.href); url.searchParams.set('adults', '3'); history.replaceState(history.state, '', url); });
    await page.getByRole('button', payButton).click();
    await page.getByText('Your selection has changed. Please review it before booking.').waitFor();
    await prepare();
    const request = '<b>Quiet room</b>';
    await page.getByLabel('Coupon code').fill('TOUR5');
    await page.getByRole('button', { name: 'Apply coupon' }).click();
    assert.match(await page.getByRole('alert').innerText(), /early-bird/);
    const beforeTotal = Number((await page.locator('main').last().innerText()).match(/Total: NGN ([\d,]+)/)[1].replaceAll(',', ''));
    await page.getByLabel('Coupon code').fill('WELCOME5');
    await page.getByRole('button', { name: 'Apply coupon' }).click();
    assert.match(await page.locator('main').last().innerText(), new RegExp(`Total: NGN ${(beforeTotal - 25000).toLocaleString('en-NG')}`));
    await page.getByLabel('Special requests (optional)').fill(request);
    assert.ok(!page.url().includes('Quiet') && !page.url().includes('ada%40'));
    const result = await page.evaluate(async () => {
      const { findPackageDealBooking } = await import('/src/data/packageDealBookings.ts');
      const oldNow = Date.now, oldRandom = Math.random;
      Date.now = () => 1234567890123;
      let calls = 0;
      Math.random = () => ++calls === 1 ? 0.1 : 0.2;
      const button = [...document.querySelectorAll('button')].find(item => item.textContent.startsWith('Pay '));
      button.click(); button.click();
      Date.now = oldNow; Math.random = oldRandom;
      const first = `PD-1234567890123-${(0.1).toString(36).slice(2, 6)}`;
      const second = `PD-1234567890123-${(0.2).toString(36).slice(2, 6)}`;
      return { first, booking: findPackageDealBooking(first), second: findPackageDealBooking(second), calls: window.__paystackCalls };
    });
    assert.equal(result.second, undefined);
    assert.equal(result.calls.length, 1);
    assert.equal(result.calls[0].amount, result.booking.quote.deposit * 100);
    assert.equal(result.booking.amountPaid, result.booking.quote.deposit);
    assert.equal(result.booking.specialRequests, request);
    assert.equal(result.booking.quote.total, beforeTotal - 25000);
    assert.equal(result.booking.quote.balance, result.booking.quote.total - result.booking.quote.deposit);
    assert.deepEqual(result.booking.travellerNames, ['Ada', 'Tomi', 'Seyi']);
    await page.getByRole('heading', { name: 'Pending confirmation' }).waitFor();
    await page.getByText(`Booking reference: ${result.first}`).waitFor();
    await page.getByText(/no real money was taken/).waitFor();
    await context.close();
  } finally { await browser?.close(); await server.close(); }
});
