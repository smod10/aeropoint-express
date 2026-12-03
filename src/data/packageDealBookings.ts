import type { PackageDeal } from '../utils/packageDealPricing';
import { quotePackageSelection, type PackageSelection } from '../utils/packageDealSelection';

type PackageQuote = Exclude<ReturnType<typeof quotePackageSelection>, { error: string }>;
export type PackageDealBooking = {
  id: string;
  deal: PackageDeal;
  selection: PackageSelection;
  quote: PackageQuote;
  travellerNames: string[];
  email: string;
  phone: string;
  specialRequests: string;
  status: 'Pending confirmation';
  amountPaid: number;
  paymentReference?: string;
  coupon?: { code: string; discount: number };
};

const bookings: PackageDealBooking[] = [];

export function createPackageDealBooking(deal: PackageDeal, selection: PackageSelection, quote: PackageQuote, travellerNames: string[], email: string, phone: string, specialRequests: string, coupon?: { code: string; discount: number }, payment?: { reference: string; amount: number }): PackageDealBooking {
  if (specialRequests.length > 500) throw new Error('Special requests must be 500 characters or fewer.');
  const booking: PackageDealBooking = structuredClone({
    id: `PD-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, deal, selection, quote, travellerNames, email, phone, specialRequests,
    status: 'Pending confirmation' as const, amountPaid: payment?.amount ?? 0, ...(payment ? { paymentReference: payment.reference } : {}), ...(coupon ? { coupon } : {}),
  });
  bookings.push(booking);
  return booking;
}

export function findPackageDealBooking(id: string): PackageDealBooking | undefined {
  return bookings.find(booking => booking.id === id);
}
