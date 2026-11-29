import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleHotelDeals } from '../src/data/hotelDeals.ts';
import { filterHotelMatches, hotelMatchUrl, hotelPricePerRoomNight, matchHotelDeal, suggestedHotelStay } from '../src/utils/hotelDealSearch.ts';
import { hotelSelectionOptions, parseHotelSelectionParams } from '../src/utils/hotelDealSelection.ts';

function fixture() {
  const deal = structuredClone(sampleHotelDeals[0]);
  deal.salesStartDate = '2030-01-01';
  deal.salesEndDate = '2030-12-31';
  deal.stayRules = { validCheckInStartDate: '2030-01-01', validCheckInEndDate: '2030-12-31', allowedCheckInWeekdays: [0, 1, 2, 3, 4, 5, 6], minimumNights: 1, maximumNights: 14, bookAtLeastDaysInAdvance: 2 };
  deal.schedule.dateRangeStart = '2030-01-01';
  deal.schedule.dateRangeEnd = '2030-12-31';
  deal.schedule.exceptions = [];
  return deal;
}
const search = { destination: 'London', checkInDate: '2030-01-10', checkOutDate: '2030-01-13', rooms: 2, adults: 3, children: 1 };
const today = '2030-01-01';

test('allocates guests to available rooms and totals the cheapest free night per room', () => {
  const match = matchHotelDeal(fixture(), search, today)[0];
  assert.equal(match.roomTypeId, 'standard');
  assert.equal(match.total, 702000);
  assert.equal(match.rooms.reduce((n, room) => n + room.adults, 0), 3);
  assert.equal(match.rooms.reduce((n, room) => n + room.children, 0), 1);
  assert.ok(match.rooms.every(room => room.nightly.filter(night => night.free).length === 1));
  assert.equal(matchHotelDeal(fixture(), { ...search, adults: 8 }, today).length, 0);
});

test('enforces check-in weekdays, length, booking lead time and sales window', () => {
  const deal = fixture();
  deal.stayRules.allowedCheckInWeekdays = [1];
  assert.equal(matchHotelDeal(deal, search, today).length, 0);
  deal.stayRules.allowedCheckInWeekdays = [0, 1, 2, 3, 4, 5, 6];
  deal.stayRules.minimumNights = 4;
  assert.equal(matchHotelDeal(deal, search, today).length, 0);
  deal.stayRules.minimumNights = 1;
  deal.stayRules.maximumNights = 2;
  assert.equal(matchHotelDeal(deal, search, today).length, 0);
  deal.stayRules.maximumNights = 14;
  assert.equal(matchHotelDeal(deal, search, '2030-01-09').length, 0);
  assert.equal(matchHotelDeal(deal, search, '2029-12-31').length, 0);
});

test('checks every night for blackout and room-specific inventory overrides', () => {
  const deal = fixture();
  const exception = { id: 'x', type: 'single-date', date: '2030-01-11', startDate: '', endDate: '', daysOfWeek: [], roomTypeIds: null, rates: [], closed: true, note: '' };
  deal.schedule.exceptions = [exception];
  assert.equal(matchHotelDeal(deal, search, today).length, 0);
  exception.closed = false;
  exception.roomTypeIds = ['standard'];
  exception.roomsAvailablePerNight = 1;
  const matches = matchHotelDeal(deal, search, today);
  assert.ok(matches.length > 0);
  assert.ok(matches.every(match => match.roomTypeId === 'family'));
});

test('active sales windows, real nightly totals, amenities and sort determine results', () => {
  const first = fixture();
  const second = structuredClone(first);
  second.id = 'second';
  second.hotel.name = 'A hotel';
  second.hotel.amenities = ['Pool'];
  second.schedule.defaultRates.forEach(rate => { rate.price *= 2; });
  const matches = [first, second].map(deal => matchHotelDeal(deal, search, today)[0]);
  const [cheap, expensive] = matches.map(hotelPricePerRoomNight);
  assert.ok(expensive > cheap);
  assert.deepEqual(filterHotelMatches(matches, [], cheap, cheap, 'price-low').map(item => item.deal.id), [first.id]);
  assert.deepEqual(filterHotelMatches(matches, ['Pool'], undefined, undefined, 'price-low').map(item => item.deal.id), ['second']);
  assert.deepEqual(filterHotelMatches(matches, [], undefined, undefined, 'price-high').map(item => item.deal.id), ['second', first.id]);
  assert.deepEqual(filterHotelMatches(matches, [], undefined, undefined, 'name').map(item => item.deal.id), ['second', first.id]);
  first.status = 'Paused';
  assert.equal(matchHotelDeal(first, search, today).length, 0);
  first.status = 'Draft';
  assert.equal(matchHotelDeal(first, search, today).length, 0);
  first.status = 'Active';
  first.salesEndDate = '2029-12-31';
  assert.equal(matchHotelDeal(first, search, today).length, 0);
  assert.equal(suggestedHotelStay(first, today, () => { throw new Error('ineligible deal was searched'); }), undefined);
});

test('a result link preserves the exact quoted selection and price', () => {
  const deal = fixture();
  const match = matchHotelDeal(deal, search, today)[0];
  const selection = parseHotelSelectionParams(new URL(hotelMatchUrl(match), 'https://example.test').searchParams);
  assert.ok(selection);
  const option = hotelSelectionOptions(deal, selection, today).find(item => item.room.id === match.roomTypeId && item.mealPlan === match.mealPlan);
  assert.equal(option.result.total, match.total);
});
