import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleHotelDeals } from '../src/data/hotelDeals.ts';
import { matchHotelDeal } from '../src/utils/hotelDealSearch.ts';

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
  assert.equal(match.total, 370000);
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
