import { Link, useParams } from 'react-router-dom';
import { findHotelDemoBooking } from '../data/hotelDealBookings';
import { formatHotelMoney } from '../utils/hotelDealSearch';

export default function HotelDealConfirmation() {
  const { id } = useParams();
  const booking = findHotelDemoBooking(id ?? '');
  if (!booking) return <main className="mx-auto max-w-3xl px-4 py-32"><p role="alert">Booking not found. In-memory bookings are lost when the page is reloaded.</p><Link className="underline" to="/hotels">Search hotels</Link></main>;
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-32"><h1 className="text-3xl font-bold text-blue-950">Pending confirmation</h1>
    <p>Booking reference: {booking.id}</p><p>Status: {booking.status}</p><p>Guest: {booking.guestName}</p><p>{booking.match.deal.hotel.name}: {booking.match.search.checkInDate} to {booking.match.search.checkOutDate}</p>
    {booking.coupon && <p>Coupon {booking.coupon.code}: −{formatHotelMoney(booking.match.deal.currency, booking.coupon.discount)}</p>}
    {booking.paymentReference && <p>Paystack reference: {booking.paymentReference}</p>}<p>Total: {formatHotelMoney(booking.match.deal.currency, booking.match.total)}</p><p>Test-mode payment; no real money was taken. This booking is in memory only and is not sent to the hotel or admin.</p>
    <Link className="underline" to="/hotels">Search hotels</Link>
  </main>;
}
