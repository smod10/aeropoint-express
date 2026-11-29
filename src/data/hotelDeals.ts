import { dealSeeds, lagosToday, offsetDate } from '../seeds/dealSeeds';
import { readSeededDeals } from '../seeds/seedStorage';
import type { HotelDeal } from '../services/hotelDealsService';

const deals = typeof localStorage === 'undefined' ? dealSeeds.hotels : readSeededDeals<HotelDeal>(localStorage, 'aeropoint-hotel-deals', dealSeeds.hotels);
export const sampleHotelDeals = deals.filter(deal => deal.status === 'Active');
export const dayOffset = (days: number) => offsetDate(lagosToday(), days);
