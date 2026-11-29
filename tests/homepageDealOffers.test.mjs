import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveDealSeeds } from '../src/seeds/dealSeeds.ts';
import { homepageDealOffers } from '../src/utils/homepageDealOffers.ts';
import { flightDealOffer, isFlightDepartureBookable } from '../src/utils/flightDealOffers.ts';
import { adaptDealsToSearchResults } from '../src/utils/dealFlightAdapter.ts';

const now = new Date('2026-06-10T08:00:00Z');
const seeds = () => resolveDealSeeds('2026-06-10');

test('homepage cards use active bookable records in display order with actual prices', () => {
  const data = seeds();
  data.airlines[0].displayOrder = 20;
  data.hotels[0].status = 'Paused';
  data.hotels[1].salesEndDate = '2026-06-09';
  data.packages[0].status = 'Expired';
  const offers = homepageDealOffers(data, now);
  assert.deepEqual(offers.flights.map(offer => offer.id), ['deal-london-paris-2', 'deal-london-return-3', 'deal-lagos-london', 'deal-abuja-dubai', 'deal-london-direct-1']);
  assert.ok(!offers.hotels.some(offer => ['hotel-london', 'seed-hotel-paddington', 'seed-hotel-draft'].includes(offer.id)));
  assert.ok(!offers.packages.some(offer => ['package-zanzibar', 'seed-package-draft'].includes(offer.id)));
  assert.match(offers.flights.find(offer => offer.id === 'deal-london-direct-1').price, /655,000/);
  assert.ok(offers.packages.every(offer => offer.href.startsWith('/packages/deals/') && offer.price && offer.detail.includes('per person')));
  assert.ok(offers.hotels.every(offer => offer.href.startsWith('/hotels/deals/') && offer.price));
});

test('flight cards use cutoff, exceptions and the exact search adapter eligibility', () => {
  const deal = seeds().airlines[0];
  deal.bookingCutOffHours = 40;
  assert.equal(isFlightDepartureBookable(deal, '2026-06-11', now), false);
  assert.equal(isFlightDepartureBookable(deal, '2026-06-12', now), true);
  deal.schedule.exceptions.push({ id: 'closed', type: 'single-date', date: '2026-06-12', startDate: '', endDate: '', daysOfWeek: [], closed: true, note: '' });
  const card = flightDealOffer(deal, now);
  const params = new URL(card.href, 'https://example.test').searchParams;
  assert.equal(params.get('depart'), '2026-06-13');
  assert.equal(params.get('adults'), '1');
  assert.equal(params.get('deal'), deal.id);
  assert.equal(adaptDealsToSearchResults([deal], { origin: params.get('from'), destination: params.get('to'), departureDate: params.get('depart'), returnDate: '', tripType: 'One-way', passengerCount: 1, today: '2026-06-10' }).length, 1);
  deal.schedule.defaultAdultPrice = 3000000;
  assert.equal(flightDealOffer(deal, now), undefined);
  deal.schedule.defaultAdultPrice = 655000;
  deal.seatsAvailable = 0;
  assert.equal(flightDealOffer(deal, now), undefined);
  deal.status = 'Draft';
  assert.equal(flightDealOffer(deal, now), undefined);
  deal.status = 'Active';
  deal.salesEndDate = '2026-06-09';
  assert.equal(flightDealOffer(deal, now), undefined);
});

test('return flight cards use the departure exception return date and reject invalid routes', () => {
  const deal = seeds().airlines[2];
  deal.schedule.exceptions.push({ id: 'return', type: 'single-date', date: '2026-06-11', startDate: '', endDate: '', daysOfWeek: [], returnDayOffset: 4, closed: false, note: '' });
  const card = flightDealOffer(deal, now);
  const params = new URL(card.href, 'https://example.test').searchParams;
  assert.equal(params.get('depart'), '2026-06-11');
  assert.equal(params.get('return'), '2026-06-15');
  deal.outboundJourney.segments[0].origin = '???';
  assert.equal(flightDealOffer(deal, now), undefined);
});
