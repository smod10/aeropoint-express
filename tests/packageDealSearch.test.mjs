import test from 'node:test';
import assert from 'node:assert/strict';
import { samplePackageDeals } from '../src/data/packageDeals.ts';
import { readPackageSearch, searchPackageDeals } from '../src/utils/packageDealSearch.ts';

const today = '2030-01-01';
function fixture() {
  const deal = structuredClone(samplePackageDeals[0]);
  deal.salesStartDate = today; deal.salesEndDate = '2030-12-31';
  deal.schedule = { dateRangeStart: '2030-01-01', dateRangeEnd: '2030-01-31', daysOfWeek: [6], defaultSeats: 2, exceptions: [] };
  deal.bookingCutoffDays = 0;
  deal.pricing.earlyBirdBookBy = '2030-01-03';
  return deal;
}

test('package search requires a bookable matching departure and group', () => {
  const deal = fixture();
  const search = { destination: 'Zanzibar', departure: '2030-01-12', travellers: 2 };
  const match = searchPackageDeals([deal], search, today);
  assert.equal(match.length, 1);
  assert.equal(match[0].selection.departure, search.departure);
  assert.equal(match[0].earlyBird, true);
  assert.equal(searchPackageDeals([deal], { ...search, departure: '2030-01-13' }, today).length, 0);
  assert.equal(searchPackageDeals([deal], { ...search, travellers: 3 }, today).length, 0);
  assert.equal(searchPackageDeals([deal], { ...search, destination: 'Paris' }, today).length, 0);
  for (const status of ['Draft', 'Paused', 'Expired']) {
    assert.equal(searchPackageDeals([{ ...deal, status }], search, today).length, 0);
  }
  assert.equal(searchPackageDeals([deal], search, '2031-01-01').length, 0);
  deal.schedule.exceptions.push({ id: 'closed', type: 'single-date', date: search.departure, startDate: '', endDate: '', daysOfWeek: [], closed: true, standardPrices: {}, earlyBirdPrices: {}, earlyBirdBookBy: '', note: '' });
  assert.equal(searchPackageDeals([deal], search, today).length, 0);
});

test('package search rejects malformed criteria', () => {
  for (const query of ['travellers=0', 'travellers=11', 'travellers=2&travellers=3', 'departure=2030-02-30']) {
    assert.equal(readPackageSearch(new URLSearchParams(query)), undefined);
  }
});
