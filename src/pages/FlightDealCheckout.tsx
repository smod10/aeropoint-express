import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Mail, ShieldCheck, User } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { dealSeeds, lagosToday } from '../seeds/dealSeeds';
import { readSeededDeals } from '../seeds/seedStorage';
import type { AirlineDeal } from '../types/airlineDeal';
import { flightCheckoutParams, quoteFlightDeal } from '../utils/flightDealCheckout';
import { priceFlightPassengers } from '../utils/flightPassengerPricing';
import PaystackPayment from '../components/PaystackPayment';
import PhoneCountrySelect from '../components/PhoneCountrySelect';
import CouponBox from '../components/CouponBox';
import { useCoupon } from '../utils/useCoupon';

const loadDeals = () => readSeededDeals<AirlineDeal>(localStorage, 'aeropoint-airline-deals-v1', dealSeeds.airlines);
const field = { label: 'block text-xs font-bold uppercase tracking-wider text-slate-500 [&>input]:mt-2 [&>select]:mt-2', input: 'w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 font-bold normal-case tracking-normal text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-900/20' };
const money = (currency: string, amount: number) => `${currency} ${amount.toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;

export default function FlightDealCheckout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [birthDates, setBirthDates] = useState<string[]>([]);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const locked = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const pendingRef = useRef<{ subtotal: number; total: number; currency: string; dealId: string } | undefined>(undefined);
  const [confirmation, setConfirmation] = useState<{ reference: string; total: number; currency: string; coupon?: { code: string; discount: number } }>();
  const params = new URLSearchParams(location.search);
  let result: ReturnType<typeof quoteFlightDeal>;
  try { result = quoteFlightDeal(params, loadDeals()); }
  catch (reason) { result = { ok: false, error: reason instanceof Error ? reason.message : 'Unable to load this flight offer.' }; }
  const basket = result.ok ? { type: 'flight' as const, dealId: result.deal.id, subtotal: result.price.people.reduce((sum, person) => sum + person.baseFare, 0), total: result.price.total, date: lagosToday(), email, isDeal: true, earlyBird: false, currency: result.deal.currency } : undefined;
  const coupon = useCoupon(basket);

  useEffect(() => {
    const safe = flightCheckoutParams(new URLSearchParams(location.search)).toString();
    const search = safe ? `?${safe}` : '';
    if (location.search !== search) navigate({ pathname: location.pathname, search }, { replace: true });
  }, [location.pathname, location.search, navigate]);

  if (!result.ok) return <main className="mx-auto max-w-3xl px-4 py-28"><h1 className="text-2xl font-bold">Flight deal checkout</h1><p role="alert" className="mt-4 text-red-700">{result.error}</p><Link className="mt-4 inline-block underline" to="/flights">Search flights</Link></main>;
  const quote = result;
  const counts = { adult: 0, child: 0, infant: 0 };
  const labels = quote.types.map(type => {
    counts[type] += 1;
    return `${type[0].toUpperCase()}${type.slice(1)} ${counts[type]}`;
  });
  const breakdown = (['adult', 'child', 'infant'] as const).flatMap(type => {
    const people = quote.price.people.filter(person => person.type === type);
    if (!people.length) return [];
    return [{ type, count: people.length, base: people[0].baseFare, taxes: people[0].taxes }];
  });
  const total = quote.price.total - coupon.discount;
  const beforePay = () => {
    if (locked.current) return false;
    setError('');
    const fail = (message: string) => { setError(message); return false; };
    if (formRef.current && !formRef.current.reportValidity()) return false;
    try {
      const current = quoteFlightDeal(new URLSearchParams(window.location.search), loadDeals());
      if (!current.ok) return fail(current.error);
      if (JSON.stringify(current) !== JSON.stringify(quote)) return fail('The flight selection or price changed. Please review it before continuing.');
      const actual = priceFlightPassengers(current.fares, current.types.map((_, index) => ({ dateOfBirth: birthDates[index] ?? '' })), current.firstDeparture, current.adults + current.children);
      if ('error' in actual) return fail(actual.error);
      if (actual.people.some((person, index) => person.type !== current.types[index])) return fail('A date of birth does not match the selected passenger age band. Please change your search.');
      const subtotal = actual.people.reduce((sum, person) => sum + person.baseFare, 0);
      coupon.check({ type: 'flight', dealId: current.deal.id, subtotal, total: actual.total, date: lagosToday(), email, isDeal: true, earlyBird: false, currency: current.deal.currency });
      pendingRef.current = { subtotal, total: actual.total, currency: current.deal.currency, dealId: current.deal.id };
      return true;
    } catch (reason) { return fail(reason instanceof Error ? reason.message : 'Unable to confirm this booking.'); }
  };
  const paid = (reference: string, amount: number) => {
    const pending = pendingRef.current;
    if (locked.current || !pending) return;
    locked.current = true;
    try { coupon.record({ type: 'flight', dealId: pending.dealId, subtotal: pending.subtotal, total: pending.total, date: lagosToday(), email, isDeal: true, earlyBird: false, currency: pending.currency }); }
    catch (reason) { console.error('Unable to record coupon use after payment:', reason); }
    setConfirmation({ reference, total: amount, currency: pending.currency, ...(coupon.applied ? { coupon: { code: coupon.applied.code, discount: coupon.discount } } : {}) });
  };
  if (confirmation) return <main className="min-h-screen bg-slate-50 px-4 pb-20 pt-28">
    <section role="status" className="mx-auto max-w-2xl space-y-3 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-10">
      <h1 className="text-2xl font-extrabold text-blue-950">Your deal booking is received</h1>
      <p className="font-bold text-amber-700">Pending ticketing</p><p>Paystack reference: {confirmation.reference}</p>
      {confirmation.coupon && <p>Coupon {confirmation.coupon.code}: −{money(confirmation.currency, confirmation.coupon.discount)}</p>}
      <p>Total: {money(confirmation.currency, confirmation.total)}</p>
      <p className="text-xs text-slate-500">Test-mode payment; no real money was taken. This confirmation is held in page memory only and is not saved.</p>
    </section>
  </main>;
  return <main className="min-h-screen bg-slate-50 pb-20 pt-24">
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
      <div className="mb-10 text-center"><h1 className="text-3xl font-extrabold text-blue-950">Flight deal checkout</h1></div>
      <div className="mt-16 flex flex-col gap-8 lg:flex-row">
        <div className="w-full space-y-6 lg:w-2/3">
          <div className="flex items-start rounded-xl border border-blue-100 bg-blue-50 p-4"><AlertCircle className="mr-3 mt-0.5 h-5 w-5 shrink-0 text-blue-900" />
            <p className="text-sm font-medium text-blue-900">Ensure names match exactly as they appear on the ID or passport you will travel with. Age bands: infant 0-1, child 2-11, adult 12+; one infant per adult, infants do not take seats. Ages are checked on the first departure date. Confirm with the airline.</p>
          </div>
          <form ref={formRef} onSubmit={event => event.preventDefault()} className="space-y-6">
            {labels.map((label, index) => <div key={label} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center border-b border-slate-200 bg-slate-100 px-6 py-4"><User className="mr-2 h-5 w-5 text-blue-900" /><h2 className="text-lg font-bold text-slate-800">Traveler Details ({label})</h2></div>
              <div className="space-y-6 p-6">
                <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
                  <label className={`${field.label} md:col-span-1`}>Title<select aria-label={`${label} title`} className={field.input}><option>Mr</option><option>Mrs</option><option>Ms</option></select></label>
                  <label className={`${field.label} md:col-span-3`}>{label} first &amp; middle name<input required type="text" placeholder="e.g. John Edward" className={field.input} /></label>
                </div>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <label className={field.label}>{label} surname<input required type="text" placeholder="e.g. Doe" className={field.input} /></label>
                  <label className={field.label}>{label} date of birth
                    <input required type="date" className={field.input} value={birthDates[index] ?? ''} onChange={event => {
                      const value = event.target.value;
                      setBirthDates(current => { const next = [...current]; next[index] = value; return next; });
                    }} />
                  </label>
                </div>
              </div>
            </div>)}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center border-b border-slate-200 bg-slate-100 px-6 py-4"><Mail className="mr-2 h-5 w-5 text-blue-900" /><h2 className="text-lg font-bold text-slate-800">Contact Information</h2></div>
              <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-2">
                <label className={field.label}>Contact email<input required type="email" placeholder="Tickets will be sent here" className={field.input} value={email} onChange={event => setEmail(event.target.value)} /></label>
                <div>
                  <span className={field.label}>Contact phone</span>
                  <div className="flex">
                    <PhoneCountrySelect aria-label="Phone country code" className="w-[44%] min-w-0 rounded-l-xl border border-r-0 border-slate-200 bg-slate-50 px-2 py-3.5 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-900/20" />
                    <input required type="tel" aria-label="Contact phone" placeholder="800 000 0000" className="w-full rounded-r-xl border border-slate-200 bg-slate-50 px-4 py-3.5 font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-900/20" />
                  </div>
                </div>
              </div>
            </div>
          </form>
          <CouponBox coupon={coupon} />
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <PaystackPayment amount={total} description="Flight booking" currency={quote.deal.currency} email={email.trim()} showBankTransfer={false} onBeforePay={beforePay} onPaid={paid} />
        </div>
        <aside className="w-full lg:w-1/3">
          <div className="sticky top-24 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 p-6">
              <h3 className="mb-4 text-sm font-extrabold uppercase tracking-wider text-blue-950">Booking Summary</h3>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                <p className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-400">Flight</p>
                <p className="font-bold text-slate-800">{quote.deal.title}</p>
                <p className="mt-1 text-sm text-slate-500">{quote.deal.outboundJourney?.segments[0].origin} to {quote.deal.outboundJourney?.segments.at(-1)?.destination}</p>
                <p className="mt-2 text-sm font-semibold text-slate-600">{quote.departure}{quote.returnDate && ` · return ${quote.returnDate}`}</p>
              </div>
            </div>
            <div className="bg-slate-50 p-6">
              <h4 className="mb-2 font-bold">Price breakdown</h4>
              <div className="mb-4 space-y-3 border-b border-slate-200 pb-4 text-sm font-medium text-slate-600">
                {breakdown.map(item => <p key={item.type}>{item.type[0].toUpperCase() + item.type.slice(1)} × {item.count}: base fare {money(quote.deal.currency, item.base)} + taxes {money(quote.deal.currency, item.taxes)} per traveller = {money(quote.deal.currency, (item.base + item.taxes) * item.count)}</p>)}
                {coupon.discount > 0 && <p>Coupon discount: −{money(quote.deal.currency, coupon.discount)}</p>}
              </div>
              <p className="text-lg font-black text-blue-900">Total: {money(quote.deal.currency, total)}</p>
              <div className="mt-4 flex items-center justify-center space-x-2 rounded-lg border border-emerald-100 bg-emerald-50 py-2 text-[10px] font-bold uppercase tracking-wider text-emerald-700"><ShieldCheck className="h-4 w-4" /><span>Bank-Grade Encryption</span></div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  </main>;
}