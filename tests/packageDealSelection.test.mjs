import test from 'node:test';
import assert from 'node:assert/strict';
import { samplePackageDeals } from '../src/data/packageDeals.ts';
import { availablePackageDepartures, packageSelectionParams, placesLeft, quotePackageSelection, readPackageSelection } from '../src/utils/packageDealSelection.ts';

const today = '2030-01-01';
function fixture() {
  const deal = structuredClone(samplePackageDeals[0]);
  deal.salesStartDate = today; deal.salesEndDate = '2030-12-31';
  deal.schedule = { dateRangeStart: '2030-01-01', dateRangeEnd: '2030-12-31', daysOfWeek: [6], defaultSeats: 20, exceptions: [] };
  deal.bookingCutoffDays = 0;
  deal.pricing.earlyBirdBookBy = '2030-01-03';
  return deal;
}
const good = { departure: '2030-01-12', adults: 2, children: [], rooms: [{ sharing: 'twin', adults: 2 }] };

test('URL allocation preserves each room and children including non-occupying infants', () => {
  const deal = fixture();
  const selection = { departure: good.departure, adults: 3, rooms: [{ sharing: 'twin', adults: 2 }, { sharing: 'triple', adults: 1 }], children: [{ age: 1, room: 0 }, { age: 8, room: 1 }, { age: 9, room: 1 }] };
  const params = packageSelectionParams(deal, selection);
  assert.equal(params.get('rooms'), 'twin-1,triple-1');
  assert.equal(params.get('alloc'), 'a2i1,a1c2');
  const restored = readPackageSelection(deal, params, today);
  assert.deepEqual(restored.selection, selection);
  assert.equal(restored.notice, '');
  assert.equal(placesLeft(deal, selection), 0);
  assert.ok(!('error' in quotePackageSelection(deal, restored.selection, today)));
});

test('invalid URL values fall back and invalid allocations are suggested when possible', () => {
  const deal = fixture();
  const base = packageSelectionParams(deal, good);
  const invalid = { departure: '2000-01-01', adults: '11', childAges: '3,4,5,6,7,8,9', rooms: 'palace-1', alloc: 'broken' };
  for (const [key, value] of Object.entries(invalid)) {
    const params = new URLSearchParams(base); params.set(key, value);
    const parsed = readPackageSelection(deal, params, today);
    assert.ok(parsed.notice, key);
    assert.notEqual(packageSelectionParams(deal, parsed.selection).get(key), value, key);
  }
  const params = new URLSearchParams(base); params.delete('alloc');
  const parsed = readPackageSelection(deal, params, today);
  assert.match(parsed.notice, /allocation/i);
  assert.deepEqual(parsed.selection.rooms, good.rooms);
});

test('closed, sold-out and cut-off departures are not offered', () => {
  const deal = fixture();
  deal.bookingCutoffDays = 10;
  deal.schedule.exceptions = [
    { id: 'closed', type: 'single-date', date: '2030-01-12', startDate: '', endDate: '', daysOfWeek: [], standardPrices: {}, earlyBirdPrices: {}, earlyBirdBookBy: '', closed: true, note: '' },
    { id: 'sold', type: 'single-date', date: '2030-01-19', startDate: '', endDate: '', daysOfWeek: [], seats: 0, standardPrices: {}, earlyBirdPrices: {}, earlyBirdBookBy: '', closed: false, note: '' },
  ];
  assert.deepEqual(availablePackageDepartures(deal, today).slice(0, 1), ['2030-01-26']);
});

test('changing a departure or traveller allocation changes the quote or blocks it', () => {
  const deal = fixture();
  deal.schedule.exceptions = [{ id: 'rate', type: 'single-date', date: '2030-01-19', startDate: '', endDate: '', daysOfWeek: [], standardPrices: { twin: 1200000 }, earlyBirdPrices: { twin: 1000000 }, earlyBirdBookBy: '', closed: false, note: '' }];
  const original = quotePackageSelection(deal, good, today);
  const different = quotePackageSelection(deal, { ...good, departure: '2030-01-19' }, today);
  assert.notEqual(original.total, different.total);
  const family = { ...good, children: [{ age: 7, room: 0 }], rooms: [{ sharing: 'triple', adults: 2 }] };
  assert.notEqual(quotePackageSelection(deal, family, today).total, original.total);
  assert.equal(quotePackageSelection(deal, { ...good, adults: 3 }, today).reason.code, 'room_mix');
});

test('all pricing failure codes produce customer-safe messages', () => {
  const cases = [
    ['invalid_input', () => {}, { ...good, children: [{ age: -1, room: 0 }] }],
    ['offer_unavailable', d => { d.status = 'Paused'; }, good],
    ['sales_window', d => { d.salesStartDate = '2030-01-02'; }, good],
    ['departure_dates', () => {}, { ...good, departure: '2031-01-01' }],
    ['departure_weekdays', () => {}, { ...good, departure: '2030-01-13' }],
    ['closed', d => { d.schedule.exceptions.push({ id: 'x', type: 'single-date', date: good.departure, startDate: '', endDate: '', daysOfWeek: [], standardPrices: {}, earlyBirdPrices: {}, earlyBirdBookBy: '', closed: true, note: '' }); }, good],
    ['no_seats', d => { d.schedule.defaultSeats = 1; }, good],
    ['group_size', d => { d.maximumGroupSize = 1; }, good],
    ['booking_cutoff', d => { d.bookingCutoffDays = 20; }, good],
    ['room_unavailable', d => { d.pricing.sharing.twin.enabled = false; }, good],
    ['room_mix', () => {}, { ...good, adults: 1 }],
    ['child_age', d => { d.pricing.childBands = []; }, { ...good, children: [{ age: 5, room: 0 }] }],
    ['children_per_adult', d => { d.pricing.maxChildrenPerAdult = 0; }, { ...good, children: [{ age: 5, room: 0 }] }],
    ['configuration', d => { d.schedule.defaultSeats = undefined; }, good],
  ];
  for (const [code, change, selection] of cases) {
    const deal = fixture(); change(deal);
    const quote = quotePackageSelection(deal, selection, today);
    assert.equal(quote.reason?.code, code, code);
    assert.ok(quote.error, code);
    if (code === 'configuration') assert.equal(quote.error, 'This offer is not available for your selection.');
  }
});
