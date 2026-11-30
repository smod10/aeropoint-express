import { canonicalAirlineSeedId, lagosToday, offsetDate } from '../seeds/dealSeeds';
import type { AirlineDeal } from '../types/airlineDeal';
import { adaptDealsToSearchResults } from './dealFlightAdapter';
import { isFlightDepartureBookable } from './flightDealOffers';
import { priceFlightPassengers } from './flightPassengerPricing';

const keys = ['deal', 'depart', 'return', 'adults', 'children', 'infants'] as const;
export function flightCheckoutParams(params: URLSearchParams): URLSearchParams {
  const safe = new URLSearchParams();
  for (const key of keys) for (const value of params.getAll(key)) safe.append(key, value);
  return safe;
}

export function quoteFlightDeal(params: URLSearchParams, deals: readonly AirlineDeal[], now = new Date()) {
  const error = (message: string) => ({ ok: false as const, error: message });
  if (keys.some(key => params.getAll(key).length > 1)) return error('Invalid selection. Please search for your flight again.');
  const id = params.get('deal') ?? '';
  const departure = params.get('depart') ?? '';
  const returnDate = params.get('return') ?? '';
  const values = ['adults', 'children', 'infants'].map(key => params.get(key) ?? '');
  if (!id || !values.every(value => /^\d+$/.test(value))) return error('Choose valid passenger counts and search for your flight again.');
  const [adults, children, infants] = values.map(Number);
  if (![adults, children, infants].every(Number.isSafeInteger) || adults < 1 || adults > 10 || children > 10 || infants > 10) return error('Choose 1–10 adults and at most 10 children and 10 infants.');
  if (infants > adults) return error('Each infant needs an adult.');
  const deal = deals.find(item => item.id === id || item.id === canonicalAirlineSeedId(id));
  if (!deal || deal.status !== 'Active' || !deal.schedule || !deal.outboundJourney?.segments.length) return error('This flight offer is no longer available.');
  try {
    if (offsetDate(departure, 0) !== departure || (returnDate && offsetDate(returnDate, 0) !== returnDate)) return error('Choose valid flight dates.');
  } catch {
    return error('Choose valid flight dates.');
  }
  if ((deal.tripType === 'Return' && (!returnDate || returnDate < departure)) || (deal.tripType !== 'Return' && returnDate)) return error('Choose valid departure and return dates.');
  if (!isFlightDepartureBookable(deal, departure, now)) return error('Booking has closed for this departure.');
  const segments = deal.outboundJourney.segments;
  const criteria = { origin: segments[0].origin, destination: segments[segments.length - 1].destination, departureDate: departure, returnDate, tripType: deal.tripType, today: lagosToday(now) };
  const adapted = adaptDealsToSearchResults([deal], { ...criteria, passengerCount: 0 })[0];
  if (!adapted) return error('This flight offer is not available for the selected dates.');
  if (!adaptDealsToSearchResults([deal], { ...criteria, passengerCount: adults + children })[0]) return error('Not enough seats are available for this group.');
  if (adapted.adultPrice < adapted.adultTaxes) return error('The adult fare is incomplete. Please contact us.');
  const firstDeparture = offsetDate(departure, segments[0].departureDayOffset);
  const types = [...Array.from({ length: adults }, () => 'adult' as const), ...Array.from({ length: children }, () => 'child' as const), ...Array.from({ length: infants }, () => 'infant' as const)];
  // Representative dates price the selected categories; real birth dates are checked before confirmation.
  const people = types.map(type => ({ dateOfBirth: offsetDate(firstDeparture, type === 'adult' ? -20 * 366 : type === 'child' ? -5 * 365 : 0) }));
  const fares = { ...deal.fares, adult: { baseFare: adapted.adultBaseFare, taxes: adapted.adultTaxes } };
  const price = priceFlightPassengers(fares, people, firstDeparture, adults + children);
  if ('error' in price) return error(price.error);
  return { ok: true as const, deal, departure, returnDate, firstDeparture, adults, children, infants, types, fares, price };
}
