import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { dayOffset, sampleHotelDeals } from '../data/hotelDeals';
import { createHotelDemoBooking } from '../data/hotelDealBookings';
import type { HotelDeal } from '../services/hotelDealsService';
import { formatHotelMoney, type HotelDealMatch } from '../utils/hotelDealSearch';
import { completeHotelSelectionParams, customerHotelFailureMessage, hotelNightsBetween, hotelSelectionMessages, hotelSelectionOptions, hotelSelectionUrlParams, logHotelConfigurationFailure, parseHotelSelectionParams, readHotelSelection, selectionInputError, selectionParams, type HotelSelection } from '../utils/hotelDealSelection';
import type { HotelStayFailureReason } from '../utils/hotelStayPricing';
import CouponBox from '../components/CouponBox';
import { useCoupon } from '../utils/useCoupon';

export default function HotelDealCheckout() {
  const { id } = useParams();
  const deal = sampleHotelDeals.find(item => item.id === id);
  if (!deal) return <main className="mx-auto max-w-3xl px-4 py-32"><p role="alert">This offer is unavailable.</p><Link className="underline" to="/hotels">Search hotels</Link></main>;
  return <Checkout key={deal.id} deal={deal} />;
}

type CheckoutResult =
  | { ok: false; error: string; reason?: HotelStayFailureReason }
  | { ok: true; quote: Exclude<NonNullable<ReturnType<typeof hotelSelectionOptions>[number]['result']>, { error: string }>; roomName: string };

function getCheckoutQuote(deal: HotelDeal, selection: HotelSelection, today: string): CheckoutResult {
  const inputError = selectionInputError(selection, today);
  if (inputError) return { ok: false, error: inputError };
  const option = hotelSelectionOptions(deal, selection, today).find(item => item.room.id === selection.roomType && item.mealPlan === selection.mealPlan);
  if (!option?.result) return { ok: false, error: hotelSelectionMessages.noOptions };
  if ('reason' in option.result) return { ok: false, error: customerHotelFailureMessage(option.result.reason), reason: option.result.reason };
  return { ok: true, quote: option.result, roomName: option.room.name };
}

function Checkout({ deal }: { deal: HotelDeal }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [error, setError] = useState('');
  const [changeSelection, setChangeSelection] = useState<HotelSelection>();
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const today = dayOffset(0);

  const snapshot = useMemo(() => {
    const params = new URLSearchParams(location.search);
    const parsed = parseHotelSelectionParams(params);
    const selection = parsed ?? readHotelSelection(deal, params, undefined, today).selection;
    return {
      selection,
      result: parsed ? getCheckoutQuote(deal, selection, today) : { ok: false as const, error: hotelSelectionMessages.reset },
      currency: deal.currency,
      taxesAndFeesIncluded: deal.taxesAndFeesIncluded,
    };
  }, [deal, location.search, today]);

  useEffect(() => {
    const safe = hotelSelectionUrlParams(new URLSearchParams(location.search)).toString();
    const search = safe ? `?${safe}` : '';
    if (location.search !== search) navigate({ pathname: location.pathname, search }, { replace: true });
  }, [location.pathname, location.search, navigate]);

  useEffect(() => {
    setError('');
    setChangeSelection(undefined);
  }, [location.search]);

  const selection = snapshot.selection;
  const result = snapshot.result;
  const quote = result.ok ? result.quote : undefined;
  const basket = quote ? { type: 'hotel' as const, dealId: deal.id, subtotal: quote.total, total: quote.total, date: today, email, isDeal: true, earlyBird: false, currency: deal.currency } : undefined;
  const coupon = useCoupon(basket);
  const changeUrl = `/hotels/deals/${deal.id}?${selectionParams(changeSelection ?? selection)}`;
  const failure = error || (!result.ok ? result.error : '');

  useEffect(() => {
    if (!result.ok && 'reason' in result && result.reason) logHotelConfigurationFailure(deal.id, selection.roomType, result.reason);
  }, [deal.id, result, selection.roomType]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (submittingRef.current || !quote) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    const reject = (message: string) => {
      setError(message);
      submittingRef.current = false;
      setSubmitting(false);
    };
    if (!name.trim() || !email.trim() || !phone.trim()) {
      reject('Enter your name, email and phone.');
      return;
    }
    if (specialRequests.length > 500) {
      reject('Special requests must be 500 characters or fewer.');
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const currentToday = dayOffset(0);
    const expected = selectionParams(selection);
    if (!completeHotelSelectionParams(params) || ![...expected].every(([key, value]) => params.get(key) === value)) {
      setChangeSelection(readHotelSelection(deal, params, undefined, currentToday).selection);
      reject('Your selection has changed. Please review it before booking.');
      return;
    }
    const current = getCheckoutQuote(deal, selection, currentToday);
    if (!current.ok) {
      if (current.reason) logHotelConfigurationFailure(deal.id, selection.roomType, current.reason);
      reject(current.error);
      return;
    }
    if (deal.currency !== snapshot.currency || deal.taxesAndFeesIncluded !== snapshot.taxesAndFeesIncluded ||
        current.quote.total !== quote.total || JSON.stringify(current.quote.rooms) !== JSON.stringify(quote.rooms)) {
      reject('The price has changed. Please review your selection before booking.');
      return;
    }
    try { coupon.record({ type: 'hotel', dealId: deal.id, subtotal: current.quote.total, total: current.quote.total, date: currentToday, email, isDeal: true, earlyBird: false, currency: deal.currency }); }
    catch (reason) { reject(reason instanceof Error ? reason.message : 'Unable to record the booking.'); return; }
    const match: HotelDealMatch = {
      deal, roomTypeId: selection.roomType, mealPlan: selection.mealPlan,
      rooms: current.quote.rooms, total: current.quote.total - coupon.discount, nights: hotelNightsBetween(selection.checkIn, selection.checkOut),
      search: { destination: deal.hotel.location, checkInDate: selection.checkIn, checkOutDate: selection.checkOut, rooms: selection.rooms, adults: selection.adults, children: selection.children },
    };
    const booking = createHotelDemoBooking(name.trim(), email.trim(), phone.trim(), match, specialRequests, coupon.applied ? { code: coupon.applied.code, discount: coupon.discount } : undefined);
    navigate(`/hotels/deal-confirmation/${booking.id}`, { replace: true });
  }

  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-28">
    <h1 className="text-3xl font-bold text-blue-950">Hotel deal checkout</h1>
    <section className="rounded-xl border bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">Your stay</h2><Link className="font-semibold text-blue-900 underline" to={changeUrl}>Change</Link></div>
      <div aria-live="polite" aria-atomic="true" className="mt-3">{failure && <p className="text-red-700">{failure}</p>}</div>
      {quote && <div className="mt-3 space-y-2">
        <p className="font-bold">{deal.hotel.name}</p>
        <p>Check-in: {selection.checkIn} · Check-out: {selection.checkOut} · {hotelNightsBetween(selection.checkIn, selection.checkOut)} nights</p>
        <p>{selection.adults} adults · {selection.children} children · {selection.rooms} rooms</p>
        <p>{result.ok && result.roomName} · {selection.mealPlan.replaceAll('-', ' ')}</p>
        <h3 className="pt-2 font-bold">Price breakdown</h3>
        {quote.rooms.map((room, index) => <div key={index} className="text-sm"><strong>Room {index + 1}: {room.adults} adults, {room.children} children</strong>{room.nightly.map(night => <p key={night.date}>{night.date}: {formatHotelMoney(snapshot.currency, night.amount)}{night.free ? ' — free night' : ''}</p>)}</div>)}
        {coupon.discount > 0 && <p>Coupon discount: −{formatHotelMoney(snapshot.currency, coupon.discount)}</p>}
        <p className="font-bold">Total: {formatHotelMoney(snapshot.currency, quote.total - coupon.discount)}</p>
        <p className="text-sm">{snapshot.taxesAndFeesIncluded ? 'Taxes and fees included' : 'Taxes and fees not included'}</p>
      </div>}
    </section>
    {quote && <CouponBox coupon={coupon} />}
    <p className="rounded-lg bg-blue-50 p-4 text-sm">No payment is taken; this booking exists only until this page is reloaded or closed.</p>
    {quote && <form onSubmit={submit} className="space-y-4 rounded-xl border bg-white p-6">
      <label className="block font-semibold">Guest name<input required value={name} onChange={event => setName(event.target.value)} className="mt-1 w-full rounded border p-3" /></label>
      <label className="block font-semibold">Email<input required type="email" value={email} onChange={event => setEmail(event.target.value)} className="mt-1 w-full rounded border p-3" /></label>
      <label className="block font-semibold">Phone<input required type="tel" value={phone} onChange={event => setPhone(event.target.value)} className="mt-1 w-full rounded border p-3" /></label>
      <label className="block font-semibold">Special requests (optional)<textarea maxLength={500} value={specialRequests} onChange={event => setSpecialRequests(event.target.value)} className="mt-1 w-full rounded border p-3" /></label>
      <p className="text-sm text-slate-600">Requests are subject to hotel confirmation. {specialRequests.length}/500 characters.</p>
      <button disabled={submitting} className="rounded-lg bg-amber-500 px-5 py-3 font-bold disabled:cursor-not-allowed disabled:opacity-50">{submitting ? 'Submitting…' : 'Submit booking'}</button>
    </form>}
  </main>;
}
