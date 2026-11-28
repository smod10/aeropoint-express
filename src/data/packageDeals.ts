import { dealSeeds } from '../seeds/dealSeeds';
import { readSeededDeals } from '../seeds/seedStorage';
import type { PackageDeal } from '../utils/packageDealPricing';

const deals = typeof localStorage === 'undefined' ? dealSeeds.packages : readSeededDeals<PackageDeal>(localStorage, 'aeropoint-package-deals', dealSeeds.packages);
export const samplePackageDeals = deals.filter(deal => deal.status === 'Active');
