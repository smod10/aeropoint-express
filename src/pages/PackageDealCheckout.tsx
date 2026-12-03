import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { loadPackageDeals } from '../data/packageDeals';
import { createPackageDealBooking } from '../data/packageDealBookings';
import { lagosToday } from '../seeds/dealSeeds';
import { packageSelectionParams, quotePackageSelection, readPackageSelection } from '../utils/packageDealSelection';
import type { PackageDeal } from '../utils/packageDealPricing';
import PaystackPayment from '../components/PaystackPayment';
import CouponBox from '../components/CouponBox';
import { useCoupon } from '../utils/useCoupon';
import { discountedPackageQuote } from '../utils/couponDeposit';

const keys = ['departure', 'adults', 'childAges', 'rooms', 'alloc'];
const money = (amount: number) => `NGN ${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

function selectionFromUrl(deal: PackageDeal, params: URLSearchParams, today: string) {
  const parsed = readPackageSelection(deal, params, today);
  const canonical = packageSelectionParams(deal, parsed.selection);
  const valid = !parsed.notice && keys.every(key => params.getAll(key).length === 1 && params.get(key) === canonical.get(key));
  return { ...parsed, valid };
}

export default function PackageDealCheckout() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [names, setNames] = useState<string[]>([]);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [requests, setRequests] = useState('');
  const [error, setError] = useState('');
  const locked = useRef(false);
  const pendingRef = useRef<{ deal: PackageDeal; fresh: NonNullable<typeof quote>; discounted: NonNullable<typeof displayed> } | undefined>(undefined);
  const today = lagosToday();
  const snapshot = useMemo(() => {
    try {
      const deal = loadPackageDeals().find(item => item.id === id);
      if (!deal) return undefined;
      const parsed = selectionFromUrl(deal, new URLSearchParams(location.search), today);
      const result = parsed.valid ? quotePackageSelection(deal, parsed.selection, today) : undefined;
      return { deal: structuredClone(deal), ...parsed, result: result && structuredClone(result) };
    } catch (reason) {
      console.error('Unable to read package deals:', reason);
      return undefined;
    }
  }, [id, location.search, today]);
  const previewQuote = snapshot?.result && !('error' in snapshot.result) ? snapshot.result : undefined;
  const basket = snapshot && previewQuote ? { type: 'package' as const, dealId: snapshot.deal.id, subtotal: previewQuote.total, total: previewQuote.total, date: today, email, isDeal: true, earlyBird: previewQuote.rooms.some(room => room.earlyBird), currency: snapshot.deal.currency } : undefined;
  const coupon = useCoupon(basket);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    for (const key of [...params.keys()]) if (!keys.includes(key)) params.delete(key);
    const search = params.toString() ? `?${params}` : '';
    if (location.search !== search) navigate({ pathname: location.pathname, search }, { replace: true });
  }, [location.pathname, location.search, navigate]);

  if (!snapshot) return <main className="mx-auto max-w-3xl px-4 py-32"><p role="alert">This offer is unavailable.</p><Link className="underline" to="/packages">Search packages</Link></main>;
  const { deal, selection, result } = snapshot;
  const quote = result && !('error' in result) ? result : undefined;
  const displayed = quote ? discountedPackageQuote(quote, deal.pricing.deposit, coupon.discount) : undefined;
  const changeUrl = `/packages/deals/${encodeURIComponent(deal.id)}?${packageSelectionParams(deal, selection)}`;
  const failure = error || (!snapshot.valid ? 'Your selection is incomplete or unavailable. Please review it.' : result && 'error' in result ? result.error : '');

  function beforePay(): boolean {
    if (locked.current || !quote) return false;
    setError('');
    const reject = (message: string) => { setError(message); return false; };
    if (Array.from({ length: selection.adults + selection.children.length }, (_, index) => names[index]).some(name => !name?.trim()) || !email.trim() || !phone.trim()) {
      return reject('Enter each traveller’s name and your contact details.');
    }
    if (requests.length > 500) return reject('Special requests must be 500 characters or fewer.');
    const params = new URLSearchParams(window.location.search);
    const expected = new URLSearchParams(location.search);
    if (keys.some(key => params.getAll(key).length !== 1 || params.get(key) !== expected.get(key))) {
      return reject('Your selection has changed. Please review it before booking.');
    }
    let current: PackageDeal | undefined;
    try { current = loadPackageDeals().find(item => item.id === deal.id); }
    catch (reason) { console.error('Unable to recheck package deals:', reason); return reject('This offer is unavailable. Please try again later.'); }
    if (!current) return reject('This offer is no longer available. Please choose another.');
    const parsed = selectionFromUrl(current, params, lagosToday());
    if (!parsed.valid) return reject('This departure is no longer available. Please review your selection.');
    const fresh = quotePackageSelection(current, parsed.selection, lagosToday());
    if ('error' in fresh) return reject(fresh.error);
    if (current.currency !== deal.currency || JSON.stringify(fresh) !== JSON.stringify(quote)) {
      return reject('The price or trip details have changed. Please review your selection before booking.');
    }
    try { coupon.check({ type: 'package', dealId: current.id, subtotal: fresh.total, total: fresh.total, date: lagosToday(), email, isDeal: true, earlyBird: fresh.rooms.some(room => room.earlyBird), currency: current.currency }); }
    catch (reason) { return reject(reason instanceof Error ? reason.message : 'Unable to check the coupon.'); }
    pendingRef.current = { deal: current, fresh, discounted: discountedPackageQuote(fresh, current.pricing.deposit, coupon.discount) };
    return true;
  }

  function paid(reference: string, amount: number) {
    const pending = pendingRef.current;
    if (locked.current || !pending) return;
    locked.current = true;
    const { deal: current, fresh, discounted } = pending;
    try { coupon.record({ type: 'package', dealId: current.id, subtotal: fresh.total, total: fresh.total, date: lagosToday(), email, isDeal: true, earlyBird: fresh.rooms.some(room => room.earlyBird), currency: current.currency }); }
    catch (reason) { console.error('Unable to record coupon use after payment:', reason); }
    const booking = createPackageDealBooking(current, selection, discounted, names.map(name => name.trim()), email.trim(), phone.trim(), requests, coupon.applied ? { code: coupon.applied.code, discount: coupon.discount } : undefined, { reference, amount });
    navigate(`/packages/deal-confirmation/${booking.id}`, { replace: true });
  }
  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-28">
    <h1 className="text-3xl font-bold text-blue-950">Package deal checkout</h1>
    <section className="rounded-xl border bg-white p-5">
      <div className="flex flex-wrap justify-between gap-2"><h2 className="text-xl font-bold">Your trip</h2><Link className="font-semibold underline" to={changeUrl}>Change</Link></div>
      <div aria-live="polite" aria-atomic="true">{failure && <p className="mt-3 text-red-700">{failure}</p>}</div>
      {quote && displayed && <div className="mt-3 space-y-2"><p className="font-bold">{deal.title} · {selection.departure}</p>
        {quote.rooms.map((room, index) => <p key={index}>Room {index + 1}, {room.sharing}: {room.adults} adults at {money(room.adultPrice)} each ({room.earlyBird ? 'early-bird' : 'standard'}){room.children.map(child => ` · child age ${child.age}: ${money(child.price)}${child.occupiesPlace ? '' : ' (no room place)'}`).join('')} · {money(room.total)}</p>)}
        {coupon.discount > 0 && <p>Coupon discount: −{money(coupon.discount)}</p>}
        <p className="font-bold">Total: {money(displayed.total)}</p><p>Deposit due now: {money(displayed.deposit)} · Balance: {money(displayed.balance)} due {quote.balanceDueDate}</p>
      </div>}
    </section>
    {quote && <CouponBox coupon={coupon} />}
    <p className="rounded-lg bg-blue-50 p-4 text-sm">You pay the deposit now; the balance is due on the date shown. This booking is held in memory only and is not sent to the operator or admin.</p>
    {quote && <form onSubmit={event => event.preventDefault()} className="space-y-4 rounded-xl border bg-white p-6">
      {Array.from({ length: selection.adults + selection.children.length }, (_, index) => <label key={index} className="block font-semibold">{index < selection.adults ? `Adult ${index + 1} name` : `Child ${index - selection.adults + 1} name`}<input required value={names[index] ?? ''} onChange={event => { const value = event.target.value; setNames(current => { const next = [...current]; next[index] = value; return next; }); }} className="mt-1 w-full rounded border p-3" /></label>)}
      <label className="block font-semibold">Email<input required type="email" value={email} onChange={event => setEmail(event.target.value)} className="mt-1 w-full rounded border p-3" /></label>
      <label className="block font-semibold">Phone<input required type="tel" value={phone} onChange={event => setPhone(event.target.value)} className="mt-1 w-full rounded border p-3" /></label>
      <label className="block font-semibold">Special requests (optional)<textarea maxLength={500} value={requests} onChange={event => setRequests(event.target.value)} className="mt-1 w-full rounded border p-3" /></label>
      <p className="text-sm text-slate-600">{requests.length}/500 characters</p>
    </form>}
    {quote && displayed && <PaystackPayment amount={displayed.total} payNow={displayed.deposit} description="Package deposit" totalLabel="Package total" currency={deal.currency} email={email.trim()} showBankTransfer={false} onBeforePay={beforePay} onPaid={paid} />}
  </main>;
}
