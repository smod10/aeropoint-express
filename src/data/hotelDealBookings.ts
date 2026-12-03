import type { HotelDealMatch } from '../utils/hotelDealSearch';

export type HotelDemoBooking = {
  id: string;
  guestName: string;
  email: string;
  phone: string;
  specialRequests: string;
  match: HotelDealMatch;
  createdAt: string;
  status: 'Pending confirmation';
  amountPaid: number;
  paymentReference?: string;
  coupon?: { code: string; discount: number };
};

const bookings: HotelDemoBooking[] = [];

export function createHotelDemoBooking(guestName: string, email: string, phone: string, match: HotelDealMatch, specialRequests: string, coupon?: { code: string; discount: number }, payment?: { reference: string; amount: number }): HotelDemoBooking {
  if (specialRequests.length > 500) throw new Error('Special requests must be 500 characters or fewer.');
  const booking: HotelDemoBooking = { id: `HD-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, guestName, email, phone, specialRequests, match: structuredClone(match), createdAt: new Date().toISOString(), status: 'Pending confirmation', amountPaid: payment?.amount ?? 0, ...(payment ? { paymentReference: payment.reference } : {}), ...(coupon ? { coupon: { ...coupon } } : {}) };
  bookings.push(booking);
  return booking;
}

export function findHotelDemoBooking(id: string): HotelDemoBooking | undefined {
  return bookings.find(booking => booking.id === id);
}
