import { Link, useParams } from 'react-router-dom';
import { findPackageDealBooking } from '../data/packageDealBookings';

export default function PackageDealConfirmation() {
  const { id } = useParams();
  const booking = findPackageDealBooking(id ?? '');
  if (!booking) return <main className="mx-auto max-w-3xl px-4 py-32"><p role="alert">Booking not found. In-memory bookings are lost when the page is reloaded.</p><Link className="underline" to="/packages">Search packages</Link></main>;
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-32"><h1 className="text-3xl font-bold text-blue-950">Pending confirmation</h1>
    <p>Booking reference: {booking.id}</p><p>Status: {booking.status}</p>{booking.coupon && <p>Coupon {booking.coupon.code}: −NGN {booking.coupon.discount.toLocaleString()}</p>}<p>Total: NGN {booking.quote.total.toLocaleString()}</p>{booking.paymentReference && <p>Paystack reference: {booking.paymentReference}</p>}<p>Deposit paid: NGN {booking.amountPaid.toLocaleString()}</p>
    <p>Balance: NGN {booking.quote.balance.toLocaleString()} due {booking.quote.balanceDueDate}</p>
    <p>Test-mode payment; no real money was taken. This booking is in memory only and is not sent to the operator or admin.</p><Link className="underline" to="/packages">Search packages</Link>
  </main>;
}
