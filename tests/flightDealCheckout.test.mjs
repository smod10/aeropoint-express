import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { offsetDate, resolveDealSeeds } from '../src/seeds/dealSeeds.ts';
import { quoteFlightDeal } from '../src/utils/flightDealCheckout.ts';

const now = new Date('2030-06-01T10:00:00Z');
const deal = resolveDealSeeds('2030-06-01').airlines.find(item => item.id === 'deal-london-direct-1');
const departure = offsetDate('2030-06-01', 10);
const params = (adults, children, infants) => new URLSearchParams({ deal: deal.id, depart: departure, adults: String(adults), children: String(children), infants: String(infants) });
const quote = (adults, children, infants, record = deal) => quoteFlightDeal(params(adults, children, infants), [record], now);

test('checkout prices all passenger categories and validates group limits', () => {
  assert.equal(quote(2, 0, 0).price.total, 1310000);
  assert.equal(quote(1, 1, 0).price.total, 1170000);
  assert.equal(quote(1, 0, 1).price.total, 770000);
  assert.match(quote(1, 0, 2).error, /Each infant needs an adult/);
  const limited = structuredClone(deal);
  limited.seatsAvailable = 1;
  assert.equal(quote(1, 0, 1, limited).ok, true);
  assert.match(quote(1, 1, 0, limited).error, /Not enough seats/);
  limited.schedule.exceptions.push({ id: 'closed', type: 'single-date', date: departure, startDate: '', endDate: '', daysOfWeek: [], seatsAvailable: 0, closed: false, note: '' });
  assert.match(quote(1, 0, 0, limited).error, /Not enough seats/);
  const invalid = params(1, 0, 0); invalid.append('adults', '2');
  assert.match(quoteFlightDeal(invalid, [deal], now).error, /Invalid selection/);
});

test('flight passenger pricing and tests are identical in both repositories', async () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const admin = path.join(path.dirname(root), 'aeropoint-admin');
  for (const parts of [['src', 'utils', 'flightPassengerPricing.ts'], ['tests', 'flightPassengerPricing.test.mjs']]) {
    assert.deepEqual(await readFile(path.join(root, ...parts)), await readFile(path.join(admin, ...parts)));
  }
});
