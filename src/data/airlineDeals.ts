import { canonicalAirlineSeedId, dealSeeds } from '../seeds/dealSeeds';
import { readSeededDeals } from '../seeds/seedStorage';
import type { AirlineDeal } from '../types/airlineDeal';

const deals = typeof localStorage === 'undefined' ? dealSeeds.airlines : readSeededDeals<AirlineDeal>(localStorage, 'aeropoint-airline-deals-v1', dealSeeds.airlines);
export const sampleAirlineDeals = deals.filter(deal => deal.status === 'Active');
export function findAirlineDeal(id: string) {
  return sampleAirlineDeals.find(deal => deal.id === id) ?? sampleAirlineDeals.find(deal => deal.id === canonicalAirlineSeedId(id));
}
