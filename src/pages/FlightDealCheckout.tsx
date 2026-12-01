import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { dealSeeds, lagosToday } from '../seeds/dealSeeds';
import { readSeededDeals } from '../seeds/seedStorage';
import type { AirlineDeal } from '../types/airlineDeal';
import { flightCheckoutParams, quoteFlightDeal } from '../utils/flightDealCheckout';
import { priceFlightPassengers } from '../utils/flightPassengerPricing';
import CouponBox from '../components/CouponBox';
import { useCoupon } from '../utils/useCoupon';

const loadDeals = () => readSeededDeals<AirlineDeal>(localStorage, 'aeropoint-airline-deals-v1', dealSeeds.airlines);
const input = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2';
const money = (currency: string, amount: number) => `${currency} ${amount.toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;

export default function FlightDealCheckout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [birthDates, setBirthDates] = useState<string[]>([]);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const locked = useRef(false);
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
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (locked.current) return;
    locked.current = true;
    setSubmitting(true);
    setError('');
    try {
      const current = quoteFlightDeal(new URLSearchParams(window.location.search), loadDeals());
      if (!current.ok) throw new Error(current.error);
      if (JSON.stringify(current) !== JSON.stringify(quote)) throw new Error('The flight selection or price changed. Please review it before continuing.');
      const actual = priceFlightPassengers(current.fares, current.types.map((_, index) => ({ dateOfBirth: birthDates[index] ?? '' })), current.firstDeparture, current.adults + current.children);
      if ('error' in actual) throw new Error(actual.error);
      if (actual.people.some((person, index) => person.type !== current.types[index])) throw new Error('A date of birth does not match the selected passenger age band. Please change your search.');
      coupon.record({ type: 'flight', dealId: current.deal.id, subtotal: actual.people.reduce((sum, person) => sum + person.baseFare, 0), total: actual.total, date: lagosToday(), email, isDeal: true, earlyBird: false, currency: current.deal.currency });
      setConfirmation({ reference: `DEAL-${Date.now()}`, total: actual.total - coupon.discount, currency: current.deal.currency, ...(coupon.applied ? { coupon: { code: coupon.applied.code, discount: coupon.discount } } : {}) });
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to confirm this preview.'); locked.current = false; setSubmitting(false); }
  };
  if (confirmation) return <main className="mx-auto max-w-3xl space-y-3 px-4 py-28">
    <h1 className="text-2xl font-bold">Your deal booking is received</h1>
    <p>Pending ticketing</p><p>Reference: {confirmation.reference}</p>
    {confirmation.coupon && <p>Coupon {confirmation.coupon.code}: −{money(confirmation.currency, confirmation.coupon.discount)}</p>}
    <p>Total: {money(confirmation.currency, confirmation.total)}</p>
    <p>No payment was processed. This simulated confirmation is held in page memory only and is not saved.</p>
  </main>;
  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-28">
    <h1 className="text-3xl font-bold text-blue-950">Flight deal checkout</h1>
    <section className="space-y-2 rounded-xl border bg-white p-5">
      <h2 className="text-xl font-bold">{quote.deal.title}</h2>
      <p>{quote.deal.outboundJourney?.segments[0].origin} to {quote.deal.outboundJourney?.segments.at(-1)?.destination} · {quote.departure}{quote.returnDate && ` · return ${quote.returnDate}`}</p>
      <p>Age bands: infant 0-1, child 2-11, adult 12+. Confirm with the airline.</p>
      <p>One infant per adult; infants do not take seats. Ages are checked on the first departure date.</p>
      <h3 className="pt-2 font-bold">Price breakdown</h3>
      {breakdown.map(item => <p key={item.type}>{item.type[0].toUpperCase() + item.type.slice(1)} × {item.count}: base fare {money(quote.deal.currency, item.base)} + taxes {money(quote.deal.currency, item.taxes)} per traveller = {money(quote.deal.currency, (item.base + item.taxes) * item.count)}</p>)}
      {coupon.discount > 0 && <p>Coupon discount: −{money(quote.deal.currency, coupon.discount)}</p>}
      <p className="font-bold">Total: {money(quote.deal.currency, quote.price.total - coupon.discount)}</p>
    </section>
    <CouponBox coupon={coupon} />
    <form className="space-y-4 rounded-xl border bg-white p-5" onSubmit={submit}>
      <h2 className="text-xl font-bold">Traveller details</h2>
      <p>Enter each traveller's date of birth to verify the selected age bands.</p>
      {labels.map((label, index) => <div key={label} className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-semibold">{label} full name<input required className={input} /></label>
        <label className="block text-sm font-semibold">{label} date of birth
          <input required type="date" className={input} value={birthDates[index] ?? ''} onChange={event => {
            const value = event.target.value;
            setBirthDates(current => { const next = [...current]; next[index] = value; return next; });
          }} />
        </label>
      </div>)}
      <label className="block text-sm font-semibold">Contact email<input required type="email" className={input} value={email} onChange={event => setEmail(event.target.value)} /></label>
      <label className="block text-sm font-semibold">Contact phone<input required type="tel" className={input} /></label>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-4">
        <h2 className="font-bold">Checkout preview</h2>
        <p>Simulate a successful payment of {money(quote.deal.currency, quote.price.total - coupon.discount)}. No payment will be processed.</p>
        <button type="submit" disabled={submitting} className="mt-3 rounded-lg bg-amber-500 px-4 py-3 font-bold disabled:opacity-50">Simulate successful payment</button>
      </section>
    </form>
  </main>;
}
