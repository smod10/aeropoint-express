import { dealSeeds } from '../seeds/dealSeeds';
import { readSeededDeals } from '../seeds/seedStorage';
import type { PackageDeal } from '../utils/packageDealPricing';

export function loadPackageDeals(): PackageDeal[] {
  const deals = typeof localStorage === 'undefined' ? dealSeeds.packages : readSeededDeals<PackageDeal>(localStorage, 'aeropoint-package-deals', dealSeeds.packages);
  return deals.filter(deal => deal.status === 'Active');
}
export const samplePackageDeals = loadPackageDeals();
