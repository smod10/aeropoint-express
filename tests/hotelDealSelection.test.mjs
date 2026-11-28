import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleHotelDeals } from '../src/data/hotelDeals.ts';
import { customerHotelFailureMessage, hotelSelectionOptions, parseHotelSelectionParams, readHotelSelection, selectionFailures, selectionInputError, selectionParams } from '../src/utils/hotelDealSelection.ts';

const today = '2030-01-01';
const valid = { checkIn: '2030-01-10', checkOut: '2030-01-13', adults: 2, children: 0, rooms: 1, roomType: 'standard', mealPlan: 'room-only' };

function fixture() {
  const deal = structuredClone(sampleHotelDeals[0]);
  deal.salesStartDate = today;
  deal.salesEndDate = '2030-12-31';
  deal.stayRules = { validCheckInStartDate: today, validCheckInEndDate: '2030-12-31', allowedCheckInWeekdays: [0, 1, 2, 3, 4, 5, 6], minimumNights: 1, maximumNights: 14, bookAtLeastDaysInAdvance: 2 };
  deal.schedule.dateRangeStart = today;
  deal.schedule.dateRangeEnd = '2030-12-31';
  deal.schedule.exceptions = [];
  return deal;
}

test('round-trips the selection without names, prices or contact information', () => {
  const params = selectionParams(valid);
  assert.deepEqual([...params.keys()], ['checkIn', 'checkOut', 'adults', 'children', 'rooms', 'roomType', 'mealPlan']);
  assert.deepEqual(readHotelSelection(fixture(), params, undefined, today), { selection: valid, notice: '' });
});

test('invalid URL parameters fall back with a notice', () => {
  const cases = [
    ['checkIn', '2029-12-31'], ['checkIn', '2030-02-30'], ['checkIn', 'not-a-date'], ['checkIn', '9999-12-31'],
    ['checkOut', '2029-12-31'], ['checkOut', '2030-01-10'], ['checkOut', '2030-01-09'], ['checkOut', '2030-02-10'],
    ['adults', '0'], ['adults', '11'], ['adults', '1.5'], ['children', '-1'], ['children', '7'], ['children', 'abc'],
    ['rooms', '0'], ['rooms', '6'], ['roomType', 'missing'], ['mealPlan', 'missing'],
  ];
  for (const [key, value] of cases) {
    const params = selectionParams(valid);
    params.set(key, value);
    const parsed = readHotelSelection(fixture(), params, undefined, today);
    assert.ok(parsed.notice, `${key}=${value}`);
    assert.equal(selectionInputError(parsed.selection, today), undefined, `${key}=${value}`);
    assert.ok(hotelSelectionOptions(fixture(), parsed.selection, today).some(option => option.room.id === parsed.selection.roomType && option.mealPlan === parsed.selection.mealPlan));
  }
  const missing = selectionParams(valid);
  missing.delete('children');
  assert.ok(readHotelSelection(fixture(), missing, undefined, today).notice);
  const mismatch = selectionParams({ ...valid, rooms: 3 });
  assert.equal(readHotelSelection(fixture(), mismatch, undefined, today).selection.adults, 3);
});

test('invalid lengths outside the deal minimum and maximum are reset on load', () => {
  const deal = fixture();
  deal.stayRules.minimumNights = 3;
  deal.stayRules.maximumNights = 4;
  for (const checkOut of ['2030-01-11', '2030-01-15']) {
    const parsed = readHotelSelection(deal, selectionParams({ ...valid, checkOut }), undefined, today);
    assert.equal(parsed.selection.checkOut, '2030-01-13');
    assert.ok(parsed.notice);
  }
});

test('keeps a known unavailable selection but defaults an unknown one to an available combination', () => {
  const deal = fixture();
  const selection = { ...valid, adults: 4 };
  assert.equal(readHotelSelection(deal, selectionParams(selection), undefined, today).selection.roomType, 'standard');
  const unknown = { ...selection, roomType: 'unknown' };
  assert.equal(readHotelSelection(deal, selectionParams(unknown), undefined, today).selection.roomType, 'family');
  const options = hotelSelectionOptions(deal, selection, today);
  assert.equal(options.find(option => option.room.id === 'standard').result.reason.code, 'too_many_guests');
  assert.ok(!('error' in options.find(option => option.room.id === 'family').result));
});

test('recalculates the price for a changed stay and identifies free nights', () => {
  const deal = fixture();
  const quote = selection => hotelSelectionOptions(deal, selection, today)[0].result;
  const one = quote({ ...valid, checkOut: '2030-01-11' });
  const three = quote(valid);
  assert.equal(one.total, 180000);
  assert.equal(three.total, 360000);
  assert.equal(three.rooms[0].nightly.filter(night => night.free).length, 1);
});

test('surfaces each pricing rule failure from the selected options', () => {
  const cases = [
    ['sales_window', d => { d.salesStartDate = '2030-01-02'; }],
    ['book_ahead', d => { d.stayRules.bookAtLeastDaysInAdvance = 10; }],
    ['check_in_dates', d => { d.stayRules.validCheckInStartDate = '2030-01-11'; }],
    ['check_in_weekdays', d => { d.stayRules.allowedCheckInWeekdays = [5, 6]; }],
    ['minimum_nights', d => { d.stayRules.minimumNights = 4; }],
    ['maximum_nights', d => { d.stayRules.maximumNights = 2; }],
    ['blackout', d => { d.schedule.exceptions.push({ id: 'closed', type: 'single-date', date: '2030-01-11', startDate: '', endDate: '', daysOfWeek: [], roomTypeIds: null, rates: [], closed: true, note: '' }); }],
    ['no_rooms', d => { d.roomTypes.forEach(room => { room.defaultRoomsAvailablePerNight = 0; }); }],
    ['too_many_guests', d => { d.roomTypes.forEach(room => { room.maxGuests = 1; }); }],
    ['rate_unavailable', d => { d.schedule.defaultRates = d.schedule.defaultRates.filter(rate => rate.occupancy !== 'double'); }],
  ];
  for (const [code, change] of cases) {
    const deal = fixture();
    change(deal);
    const failures = selectionFailures(deal, valid, today, hotelSelectionOptions(deal, valid, today));
    assert.equal(failures[0]?.code, code, code);
    assert.ok(failures[0].message, code);
  }
});

test('exposes independent failures after the first rule without reporting failed allocations for a successful option', () => {
  const deal = fixture();
  deal.stayRules.allowedCheckInWeekdays = [5, 6];
  deal.stayRules.minimumNights = 4;
  const failures = selectionFailures(deal, valid, today, hotelSelectionOptions(deal, valid, today));
  assert.deepEqual(failures.map(reason => reason.code), ['check_in_weekdays', 'minimum_nights']);
});

test('reports invalid interactive edits without silently changing them', () => {
  assert.match(selectionInputError({ ...valid, checkOut: valid.checkIn }, today), /valid dates/i);
  assert.match(selectionInputError({ ...valid, checkOut: '2030-02-10' }, today), /1–30 nights/);
  assert.match(selectionInputError({ ...valid, rooms: 3 }, today), /one adult per room/);
});

test('hides configuration errors and uses the customer limits for pricing input errors', () => {
  for (const code of ['capacity_missing', 'availability_missing']) {
    const reason = { code, message: 'Configuration detail for admin and logs' };
    assert.equal(customerHotelFailureMessage(reason), "This offer isn't available for your dates.");
    assert.equal(reason.message, 'Configuration detail for admin and logs');
  }
  assert.match(customerHotelFailureMessage({ code: 'invalid_input', message: 'Choose 1–8 rooms and 1–365 nights.' }), /1–30 nights.*1–5 rooms.*1–10 adults.*0–6 children/);
});

test('checkout parsing requires one of each URL parameter without accepting malformed counts', () => {
  const params = selectionParams(valid);
  assert.deepEqual(parseHotelSelectionParams(params), valid);
  params.append('rooms', '2');
  assert.equal(parseHotelSelectionParams(params), undefined);
  params.delete('rooms');
  params.set('rooms', '1.5');
  assert.equal(parseHotelSelectionParams(params), undefined);
});

test('new quotes never reuse cached rates from an earlier deal or date', () => {
  const deal = fixture();
  const quote = selection => hotelSelectionOptions(deal, selection, today)[0].result.total;
  assert.equal(quote({ ...valid, checkOut: '2030-01-11' }), 180000);
  deal.schedule.defaultRates.find(rate => rate.roomTypeId === 'standard' && rate.occupancy === 'double').price = 120000;
  assert.equal(quote({ ...valid, checkOut: '2030-01-11' }), 120000);
  deal.schedule.exceptions.push({ id: 'rate', type: 'single-date', date: '2030-01-11', startDate: '', endDate: '', daysOfWeek: [], roomTypeIds: null, rates: [{ roomTypeId: 'standard', occupancy: 'double', mealPlan: 'room-only', price: 180000 }], closed: false, note: '' });
  assert.equal(quote({ ...valid, checkIn: '2030-01-11', checkOut: '2030-01-12' }), 180000);
});
