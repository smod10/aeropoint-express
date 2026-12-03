import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

test('homepage offer buttons and arrows link to eligible deals and flight modal follows the URL', async () => {
  const server = await createServer({ configFile: undefined, cacheDir: path.join('node_modules', '.vite-home-offers-test'), logLevel: 'error', server: { host: '127.0.0.1', port: 49152 + process.pid % 10000 } });
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({ channel: process.env.HOTEL_TEST_BROWSER ?? 'msedge', headless: true });
    const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
    context.setDefaultTimeout(90000);
    context.setDefaultNavigationTimeout(90000);
    await context.route(/^https?:\/\/(?!127\.0\.0\.1(?::|\/))/, route => route.abort());
    const page = await context.newPage();
    const base = `http://127.0.0.1:${server.httpServer.address().port}`;
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    const flights = page.getByRole('group', { name: 'Choose featured offers' }).locator('xpath=ancestor::section');
    const cards = flights.locator('a[aria-label^="View "]');
    const collectLinks = async () => {
      const links = [];
      const next = flights.getByRole('button', { name: 'Scroll curated experiences right' });
      while (true) {
        links.push(await cards.first().getAttribute('href'));
        if (await next.isDisabled()) break;
        await next.click();
      }
      return links;
    };
    await cards.first().waitFor();
    assert.equal(await page.getByRole('region', { name: 'Hotel offers' }).count(), 0);
    assert.doesNotMatch(await flights.innerText(), /rating|reviews|4\.9/i);
    const flightLinks = await collectLinks();
    assert.equal(flightLinks.length, 5);
    assert.ok(flightLinks.every(href => !href.includes('accra') && !href.includes('expired')));
    const carousel = cards.first().locator('..');
    assert.equal(await carousel.evaluate(element => element.scrollWidth <= element.clientWidth), true);
    await flights.getByRole('button', { name: 'Scroll curated experiences left' }).click();
    assert.equal(await cards.first().getAttribute('href'), flightLinks[flightLinks.length - 2]);
    for (const href of flightLinks) {
      const tab = await context.newPage();
      await tab.goto(`${base}${href}`, { waitUntil: 'domcontentloaded' });
      const dialog = tab.getByRole('dialog', { name: 'Flight Itinerary & Details' });
      await dialog.waitFor();
      const dealId = new URL(tab.url()).searchParams.get('deal');
      const flightNumber = await tab.evaluate(async id => (await import('/src/data/airlineDeals.ts')).sampleAirlineDeals.find(deal => deal.id === id).outboundJourney.segments[0].flightNumber, dealId);
      assert.match(await dialog.innerText(), new RegExp(flightNumber));
      if (dealId === 'deal-abuja-dubai') assert.equal(await tab.getByText('BA 075', { exact: true }).count(), 0);
      if (href === flightLinks[0]) {
        await tab.reload({ waitUntil: 'domcontentloaded' });
        await dialog.waitFor();
        await tab.goBack();
        await dialog.waitFor({ state: 'hidden' });
        assert.equal(new URL(tab.url()).searchParams.has('deal'), false);
        await tab.goForward();
        await dialog.waitFor();
        await tab.getByRole('button', { name: 'Close flight details' }).focus();
        await tab.keyboard.press('Shift+Tab');
        assert.equal(await tab.evaluate(() => document.activeElement?.textContent?.trim()), 'Continue to Book');
        await tab.keyboard.press('Tab');
        assert.equal(await tab.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Close flight details');
        await tab.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        assert.equal(await dialog.count(), 0);
        assert.equal(new URL(tab.url()).searchParams.has('deal'), false);
        const trigger = tab.locator(`[data-deal-id="${dealId}"]`).getByRole('button', { name: 'Book Now' });
        await trigger.click();
        await dialog.waitFor();
        await tab.goBack();
        await dialog.waitFor({ state: 'hidden' });
        assert.equal(await trigger.evaluate(element => document.activeElement === element), true);
      }
      await tab.close();
    }

    assert.equal(await page.getByRole('tablist').count(), 0);
    for (const [label, expectedPath] of [['Stays', '/hotels/deals/'], ['Tours', '/packages/deals/']]) {
      await flights.getByRole('button', { name: label, exact: true }).click();
      const links = await collectLinks();
      assert.equal(links.length, label === 'Stays' ? 9 : 7);
      assert.ok(links.every(href => href.startsWith(expectedPath) && !href.includes('draft')));
      for (const href of links) {
        const tab = await context.newPage();
        await tab.goto(`${base}${href}`, { waitUntil: 'domcontentloaded' });
        await tab.getByRole('heading', { name: label === 'Stays' ? 'Your stay' : 'Your trip' }).waitFor();
        assert.equal(await tab.getByText('This offer is unavailable.').count(), 0, href);
        assert.ok(await tab.getByRole('heading', { name: label === 'Stays' ? 'Your stay' : 'Your trip' }).count(), href);
        await tab.close();
      }
    }

    for (const id of ['', 'invalid-id', 'deal-lagos-accra', 'deal-lagos-paris-expired']) {
      const invalid = new URL(`${base}${flightLinks[0]}`);
      invalid.searchParams.set('deal', id);
      await page.goto(invalid.href, { waitUntil: 'domcontentloaded' });
      await page.getByText('This offer is no longer available.').waitFor();
      assert.equal(await page.getByRole('dialog').count(), 0);
      assert.ok(await page.getByText(/Showing \d+ results/).count());
    }
    const mismatch = new URL(`${base}${flightLinks[0]}`);
    mismatch.searchParams.set('to', 'ACC');
    await page.goto(mismatch.href, { waitUntil: 'domcontentloaded' });
    await page.getByText('This offer is no longer available.').waitFor();
    assert.equal(await page.getByRole('dialog').count(), 0);
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.getByRole('group', { name: 'Choose featured offers' }).waitFor();
    await page.evaluate(async () => {
      const { sampleAirlineDeals } = await import('/src/data/airlineDeals.ts');
      const existing = structuredClone(sampleAirlineDeals[0]);
      const added = { ...structuredClone(existing), id: 'stored-flight', isSeed: false, title: 'Saved flight offer', featured: false, displayOrder: -1 };
      localStorage.setItem('aeropoint-airline-deals-v1', JSON.stringify({ records: [{ ...existing, status: 'Paused' }, added], deletedSeedIds: [] }));
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    const storedFlights = page.getByRole('group', { name: 'Choose featured offers' }).locator('xpath=ancestor::section');
    await storedFlights.getByRole('link', { name: 'View Saved flight offer offer' }).waitFor();
    assert.equal(await storedFlights.locator('a[aria-label^="View "]').first().getAttribute('aria-label'), 'View Saved flight offer offer');
    assert.equal(await storedFlights.getByRole('link', { name: 'View Lagos to London Direct offer' }).count(), 0);
    await page.evaluate(async () => {
      const { sampleAirlineDeals } = await import('/src/data/airlineDeals.ts');
      const { sampleHotelDeals } = await import('/src/data/hotelDeals.ts');
      const { samplePackageDeals } = await import('/src/data/packageDeals.ts');
      const { dealSeeds } = await import('/src/seeds/dealSeeds.ts');
      for (const [key, deals, seeds] of [['aeropoint-airline-deals-v1', sampleAirlineDeals, dealSeeds.airlines], ['aeropoint-hotel-deals', sampleHotelDeals, dealSeeds.hotels], ['aeropoint-package-deals', samplePackageDeals, dealSeeds.packages]]) {
        localStorage.setItem(key, JSON.stringify({ records: [], deletedSeedIds: [...deals, ...seeds].map(deal => deal.id) }));
      }
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    for (const label of ['Flight offers', 'Stays', 'Tours']) {
      await flights.getByRole('button', { name: label, exact: true }).click();
      await page.getByText('No offers are currently available.').waitFor();
      assert.equal(await cards.count(), 0);
    }
  } finally {
    await browser?.close();
    await server.close();
  }
});
