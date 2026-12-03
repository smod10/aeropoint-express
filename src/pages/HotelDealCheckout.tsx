import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { dayOffset, sampleHotelDeals } from '../data/hotelDeals';
import { createHotelDemoBooking } from '../data/hotelDealBookings';
import type { HotelDeal } from '../services/hotelDealsService';
import { formatHotelMoney, type HotelDealMatch } from '../utils/hotelDealSearch';
import { completeHotelSelectionParams, customerHotelFailureMessage, hotelNightsBetween, hotelSelectionMessages, hotelSelectionOptions, hotelSelectionUrlParams, logHotelConfigurationFailure, parseHotelSelectionParams, readHotelSelection, selectionInputError, selectionParams, type HotelSelection } from '../utils/hotelDealSelection';
import type { HotelStayFailureReason } from '../utils/hotelStayPricing';
import PaystackPayment from '../components/PaystackPayment';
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
  const submittingRef = useRef(false);
  const pendingRef = useRef<{ quote: Extract<CheckoutResult, { ok: true }>['quote']; date: string } | undefined>(undefined);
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

  function beforePay(): boolean {
    if (submittingRef.current || !quote) return false;
    setError('');
    const reject = (message: string) => {
      setError(message);
      return false;
    };
    if (!name.trim() || !email.trim() || !phone.trim()) return reject('Enter your name, email and phone.');
    if (specialRequests.length > 500) return reject('Special requests must be 500 characters or fewer.');

    const params = new URLSearchParams(window.location.search);
    const currentToday = dayOffset(0);
    const expected = selectionParams(selection);
    if (!completeHotelSelectionParams(params) || ![...expected].every(([key, value]) => params.get(key) === value)) {
      setChangeSelection(readHotelSelection(deal, params, undefined, currentToday).selection);
      return reject('Your selection has changed. Please review it before booking.');
    }
    const current = getCheckoutQuote(deal, selection, currentToday);
    if (!current.ok) {
      if (current.reason) logHotelConfigurationFailure(deal.id, selection.roomType, current.reason);
      return reject(current.error);
    }
    if (deal.currency !== snapshot.currency || deal.taxesAndFeesIncluded !== snapshot.taxesAndFeesIncluded ||
        current.quote.total !== quote.total || JSON.stringify(current.quote.rooms) !== JSON.stringify(quote.rooms)) {
      return reject('The price has changed. Please review your selection before booking.');
    }
    try { coupon.check({ type: 'hotel', dealId: deal.id, subtotal: current.quote.total, total: current.quote.total, date: currentToday, email, isDeal: true, earlyBird: false, currency: deal.currency }); }
    catch (reason) { return reject(reason instanceof Error ? reason.message : 'Unable to check the coupon.'); }
    pendingRef.current = { quote: current.quote, date: currentToday };
    return true;
  }

  function paid(reference: string, amount: number) {
    const pending = pendingRef.current;
    if (submittingRef.current || !pending) return;
    submittingRef.current = true;
    try { coupon.record({ type: 'hotel', dealId: deal.id, subtotal: pending.quote.total, total: pending.quote.total, date: pending.date, email, isDeal: true, earlyBird: false, currency: deal.currency }); }
    catch (reason) { console.error('Unable to record coupon use after payment:', reason); }
    const match: HotelDealMatch = {
      deal, roomTypeId: selection.roomType, mealPlan: selection.mealPlan,
      rooms: pending.quote.rooms, total: pending.quote.total - coupon.discount, nights: hotelNightsBetween(selection.checkIn, selection.checkOut),
      search: { destination: deal.hotel.location, checkInDate: selection.checkIn, checkOutDate: selection.checkOut, rooms: selection.rooms, adults: selection.adults, children: selection.children },
    };
    const booking = createHotelDemoBooking(name.trim(), email.trim(), phone.trim(), match, specialRequests, coupon.applied ? { code: coupon.applied.code, discount: coupon.discount } : undefined, { reference, amount });
    navigate(`/hotels/deal-confirmation/${booking.id}`, { replace: true });
  }
  const cover = deal.hotel.photos.find(photo => photo.id === deal.hotel.coverPhotoId) ?? deal.hotel.photos[0];
  return <main className="bg-slate-50 min-h-screen pt-24 pb-20">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
    <div className="mb-10 text-center"><h1 className="text-3xl font-extrabold text-blue-950 mb-6">Hotel deal checkout</h1></div>
    <div className="flex flex-col lg:flex-row gap-8 mt-16">
    <div className="w-full lg:w-2/3 space-y-6">
    <p className="rounded-lg bg-blue-50 p-4 text-sm">After payment this booking exists only until this page is reloaded or closed; it is not sent to the hotel or admin.</p>
    {quote && <form onSubmit={event => event.preventDefault()} className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-slate-100 px-6 py-4 border-b border-slate-200"><h2 className="font-bold text-slate-800 text-lg">Primary Guest Details</h2></div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <label className="block font-semibold">Guest name<input required value={name} onChange={event => setName(event.target.value)} className="mt-1 w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5" /></label>
          <label className="block font-semibold">Email<input required type="email" value={email} onChange={event => setEmail(event.target.value)} className="mt-1 w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5" /></label>
          <label className="block font-semibold">Phone<input required type="tel" value={phone} onChange={event => setPhone(event.target.value)} className="mt-1 w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5" /></label>
        </div>
      </div>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <label className="block font-semibold">Special requests (optional)<textarea maxLength={500} value={specialRequests} onChange={event => setSpecialRequests(event.target.value)} className="mt-1 w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3" /></label>
        <p className="text-sm text-slate-600">Requests are subject to hotel confirmation. {specialRequests.length}/500 characters.</p>
      </div>
    </form>}
    {quote && <PaystackPayment amount={quote.total - coupon.discount} description="Hotel booking" currency={deal.currency} email={email.trim()} showBankTransfer={false} onBeforePay={beforePay} onPaid={paid} />}
    </div>
    <aside className="w-full lg:w-1/3">
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm sticky top-24 overflow-hidden">
      {cover && <div className="h-32 relative">
        <img src={cover.src} alt={cover.alt} loading="lazy" width="1200" height="800" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-blue-950/80 to-transparent" />
        <div className="absolute bottom-4 left-4 text-white"><h2 className="font-bold text-xl leading-tight">{deal.hotel.name}</h2><p className="text-xs text-blue-200 mt-1">{deal.hotel.location}</p></div>
      </div>}
      <div className="p-6 bg-slate-50">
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
      {quote && <CouponBox coupon={coupon} />}
      </div>
    </section>
    </aside>
    </div>
    </div>
  </main>;
}
