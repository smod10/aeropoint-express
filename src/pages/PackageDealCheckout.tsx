import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { loadPackageDeals } from '../data/packageDeals';
import { createPackageDealBooking } from '../data/packageDealBookings';
import { lagosToday } from '../seeds/dealSeeds';
import { packageSelectionParams, quotePackageSelection, readPackageSelection } from '../utils/packageDealSelection';
import type { PackageDeal } from '../utils/packageDealPricing';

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
  const [submitting, setSubmitting] = useState(false);
  const locked = useRef(false);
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

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    for (const key of [...params.keys()]) if (!keys.includes(key)) params.delete(key);
    const search = params.toString() ? `?${params}` : '';
    if (location.search !== search) navigate({ pathname: location.pathname, search }, { replace: true });
  }, [location.pathname, location.search, navigate]);

  if (!snapshot) return <main className="mx-auto max-w-3xl px-4 py-32"><p role="alert">This offer is unavailable.</p><Link className="underline" to="/packages">Search packages</Link></main>;
  const { deal, selection, result } = snapshot;
  const quote = result && !('error' in result) ? result : undefined;
  const changeUrl = `/packages/deals/${encodeURIComponent(deal.id)}?${packageSelectionParams(deal, selection)}`;
  const failure = error || (!snapshot.valid ? 'Your selection is incomplete or unavailable. Please review it.' : result && 'error' in result ? result.error : '');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (locked.current || !quote) return;
    locked.current = true;
    setSubmitting(true);
    const reject = (message: string) => { setError(message); locked.current = false; setSubmitting(false); };
    if (Array.from({ length: selection.adults + selection.children.length }, (_, index) => names[index]).some(name => !name?.trim()) || !email.trim() || !phone.trim()) {
      reject('Enter each traveller’s name and your contact details.');
      return;
    }
    if (requests.length > 500) { reject('Special requests must be 500 characters or fewer.'); return; }
    const params = new URLSearchParams(window.location.search);
    const expected = new URLSearchParams(location.search);
    if (keys.some(key => params.getAll(key).length !== 1 || params.get(key) !== expected.get(key))) {
      reject('Your selection has changed. Please review it before booking.');
      return;
    }
    let current: PackageDeal | undefined;
    try { current = loadPackageDeals().find(item => item.id === deal.id); }
    catch (reason) { console.error('Unable to recheck package deals:', reason); reject('This offer is unavailable. Please try again later.'); return; }
    if (!current) { reject('This offer is no longer available. Please choose another.'); return; }
    const parsed = selectionFromUrl(current, params, lagosToday());
    if (!parsed.valid) { reject('This departure is no longer available. Please review your selection.'); return; }
    const fresh = quotePackageSelection(current, parsed.selection, lagosToday());
    if ('error' in fresh) { reject(fresh.error); return; }
    if (current.currency !== deal.currency || JSON.stringify(fresh) !== JSON.stringify(quote)) {
      reject('The price or trip details have changed. Please review your selection before booking.');
      return;
    }
    const booking = createPackageDealBooking(current, selection, fresh, names.map(name => name.trim()), email.trim(), phone.trim(), requests);
    navigate(`/packages/deal-confirmation/${booking.id}`, { replace: true });
  }

  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-28">
    <h1 className="text-3xl font-bold text-blue-950">Package deal checkout</h1>
    <section className="rounded-xl border bg-white p-5">
      <div className="flex flex-wrap justify-between gap-2"><h2 className="text-xl font-bold">Your trip</h2><Link className="font-semibold underline" to={changeUrl}>Change</Link></div>
      <div aria-live="polite" aria-atomic="true">{failure && <p className="mt-3 text-red-700">{failure}</p>}</div>
      {quote && <div className="mt-3 space-y-2"><p className="font-bold">{deal.title} · {selection.departure}</p>
        {quote.rooms.map((room, index) => <p key={index}>Room {index + 1}, {room.sharing}: {room.adults} adults at {money(room.adultPrice)} each ({room.earlyBird ? 'early-bird' : 'standard'}){room.children.map(child => ` · child age ${child.age}: ${money(child.price)}${child.occupiesPlace ? '' : ' (no room place)'}`).join('')} · {money(room.total)}</p>)}
        <p className="font-bold">Total: {money(quote.total)}</p><p>Simulated deposit: {money(quote.deposit)} · Balance: {money(quote.balance)} due {quote.balanceDueDate}</p>
      </div>}
    </section>
    <p className="rounded-lg bg-blue-50 p-4 text-sm">The deposit is simulated. No payment will be processed. This booking is held in memory only and is not sent to the operator or admin.</p>
    {quote && <form onSubmit={submit} className="space-y-4 rounded-xl border bg-white p-6">
      {Array.from({ length: selection.adults + selection.children.length }, (_, index) => <label key={index} className="block font-semibold">{index < selection.adults ? `Adult ${index + 1} name` : `Child ${index - selection.adults + 1} name`}<input required value={names[index] ?? ''} onChange={event => { const value = event.target.value; setNames(current => { const next = [...current]; next[index] = value; return next; }); }} className="mt-1 w-full rounded border p-3" /></label>)}
      <label className="block font-semibold">Email<input required type="email" value={email} onChange={event => setEmail(event.target.value)} className="mt-1 w-full rounded border p-3" /></label>
      <label className="block font-semibold">Phone<input required type="tel" value={phone} onChange={event => setPhone(event.target.value)} className="mt-1 w-full rounded border p-3" /></label>
      <label className="block font-semibold">Special requests (optional)<textarea maxLength={500} value={requests} onChange={event => setRequests(event.target.value)} className="mt-1 w-full rounded border p-3" /></label>
      <p className="text-sm text-slate-600">{requests.length}/500 characters</p>
      <button disabled={submitting} className="rounded-lg bg-amber-500 px-5 py-3 font-bold disabled:opacity-50">{submitting ? 'Submitting…' : 'Submit booking'}</button>
    </form>}
  </main>;
}
