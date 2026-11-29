import test from 'node:test';
import assert from 'node:assert/strict';
import { createHotelDemoBooking, findHotelDemoBooking } from '../src/data/hotelDealBookings.ts';
import { sampleHotelDeals, dayOffset } from '../src/data/hotelDeals.ts';
import { matchHotelDeal } from '../src/utils/hotelDealSearch.ts';

test('special requests remain plain text in the booking and respect the 500 character limit', () => {
  const search = { destination: 'London', checkInDate: dayOffset(5), checkOutDate: dayOffset(6), rooms: 1, adults: 2, children: 0 };
  const match = matchHotelDeal(sampleHotelDeals[0], search, dayOffset(0))[0];
  const request = '<script>alert(1)</script>' + 'x'.repeat(475);
  assert.equal(request.length, 500);
  const booking = createHotelDemoBooking('Guest', 'guest@example.test', '123', match, request);
  assert.equal(findHotelDemoBooking(booking.id).specialRequests, request);
  assert.throws(() => createHotelDemoBooking('Guest', 'guest@example.test', '123', match, request + 'x'), /500 characters/);
});
