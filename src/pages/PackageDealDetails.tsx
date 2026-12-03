import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { samplePackageDeals } from '../data/packageDeals';
import { lagosToday } from '../seeds/dealSeeds';
import { packageSharingPlaces, packageSharingTypes } from '../utils/packageDealPricing';
import type { PackageDeal, PackageSharing } from '../utils/packageDealPricing';
import { availablePackageDepartures, childOccupiesPlace, packageSelectionLimits, packageSelectionParams, placesLeft, quotePackageSelection, readPackageSelection } from '../utils/packageDealSelection';
import type { PackageSelection } from '../utils/packageDealSelection';
import { notifyDealSelectionChange, useDealSelectionSearch } from '../utils/dealSelectionUrl';

const input = 'mt-1 w-full rounded-lg border border-slate-400 bg-white px-3 py-2';
const sharingName = (type: PackageSharing) => ({ single: 'Single', twin: 'Twin share', triple: 'Triple share', quad: 'Quad share' })[type];
const money = (amount: number) => `NGN ${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export default function PackageDealDetails() {
  const { id } = useParams();
  const deal = samplePackageDeals.find(item => item.id === id);
  if (!deal) return <main className="mx-auto max-w-5xl px-4 py-32"><p role="alert">This offer is unavailable.</p><a className="underline" href="/packages">Package search</a></main>;
  return <DealDetails key={deal.id} deal={deal} />;
}

function DealDetails({ deal }: { deal: PackageDeal }) {
  const location = useLocation();
  const searchParams = useDealSelectionSearch();
  const navigate = useNavigate();
  const today = lagosToday();
  const initialized = useRef(false);
  const [notice, setNotice] = useState(() => readPackageSelection(deal, new URLSearchParams(location.search), today).notice);
  const selection = readPackageSelection(deal, new URLSearchParams(searchParams), today, initialized.current).selection;

  useLayoutEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const parsed = readPackageSelection(deal, new URLSearchParams(window.location.search), today);
    const canonical = `?${packageSelectionParams(deal, parsed.selection)}`;
    if (canonical !== window.location.search) {
      navigate({ pathname: location.pathname, search: canonical }, { replace: true });
      notifyDealSelectionChange();
    }
  }, [deal, location.pathname, navigate, today]);

  const update = (change: (current: PackageSelection) => PackageSelection) => {
    const current = readPackageSelection(deal, new URLSearchParams(window.location.search), today, true).selection;
    const next = change(current);
    setNotice('');
    const search = `?${packageSelectionParams(deal, next)}`;
    if (search !== window.location.search) {
      navigate({ pathname: location.pathname, search });
      notifyDealSelectionChange();
    }
  };
  const changeRoomCount = (type: PackageSharing, count: number) => {
    update(current => {
      const existing = current.rooms.filter(room => room.sharing === type).length;
      const rooms = [...current.rooms];
      if (count > existing) rooms.push(...Array.from({ length: count - existing }, () => ({ sharing: type, adults: 0 })));
      else for (let i = existing; i > count; i--) {
        const index = rooms.map(room => room.sharing).lastIndexOf(type);
        rooms.splice(index, 1);
      }
      if (!rooms.length || rooms.length > packageSelectionLimits.rooms) return current;
      const oldToNew = current.rooms.map(room => rooms.indexOf(room));
      return { ...current, rooms, children: current.children.map(child => ({ ...child, room: oldToNew[child.room] >= 0 ? oldToNew[child.room] : 0 })) };
    });
  };
  const departures = availablePackageDepartures(deal, today);
  const quote = quotePackageSelection(deal, selection, today);
  const assignedAdults = selection.rooms.reduce((sum, room) => sum + room.adults, 0);

  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-28">
    <div><p className="font-bold text-amber-700">Special offer</p><h1 className="text-3xl font-bold text-blue-950">{deal.title}</h1>{deal.destination && <p>{deal.destination}</p>}{deal.durationDays !== undefined && <p>{deal.durationDays} days{deal.durationNights !== undefined && ` · ${deal.durationNights} nights`}</p>}</div>
    {deal.photos.length > 0 && <div className="flex snap-x gap-3 overflow-x-auto">{deal.photos.map(photo => <img className="h-56 w-80 max-w-full shrink-0 snap-start rounded-xl object-cover" key={photo.id} src={photo.src} alt={photo.alt} loading="lazy" width="1200" height="800" />)}</div>}
    {deal.isSeed && <p className="text-xs text-slate-500">Photos are illustrative and may not show this destination.</p>}
    {deal.description && <p>{deal.description}</p>}
    {deal.itinerary.length > 0 && <section><h2 className="text-xl font-bold">Itinerary</h2><ol className="mt-2 space-y-2">{deal.itinerary.map(day => <li key={day.id}><strong>Day {day.day}: {day.title}</strong><p>{day.description}</p></li>)}</ol></section>}
    {deal.inclusions.length > 0 && <section><h2 className="text-xl font-bold">Included</h2><p>{deal.inclusions.join(' · ')}</p></section>}
    {deal.exclusions.length > 0 && <section><h2 className="text-xl font-bold">Not included</h2><p>{deal.exclusions.join(' · ')}</p></section>}
    {deal.cancellationScale.length > 0 && <section><h2 className="text-xl font-bold">Cancellation</h2><ul>{deal.cancellationScale.map(tier => <li key={tier.id}>{tier.daysBefore} days before departure: {tier.chargePercent}% charge</li>)}</ul></section>}
    {deal.visaNotes && <section><h2 className="text-xl font-bold">Visa notes</h2><p>{deal.visaNotes}</p></section>}
    {deal.passportNotes && <section><h2 className="text-xl font-bold">Passport notes</h2><p>{deal.passportNotes}</p></section>}
    {deal.departureCity && <p>Departure city: {deal.departureCity}{deal.meetingPoint && ` · Meeting point: ${deal.meetingPoint}`}</p>}
    <section className="space-y-4 rounded-xl border bg-white p-5"><h2 className="text-xl font-bold">Your trip</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <label>Departure<select className={input} value={selection.departure} onChange={event => update(current => ({ ...current, departure: event.target.value }))}>{departures.length === 0 && <option value="">No departures available</option>}{departures.map(date => <option value={date} key={date}>{date}</option>)}</select></label>
        <label>Adults<select className={input} value={selection.adults} onChange={event => update(current => ({ ...current, adults: Number(event.target.value) }))}>{Array.from({ length: packageSelectionLimits.adults }, (_, i) => <option key={i + 1}>{i + 1}</option>)}</select></label>
        <label>Children<select className={input} value={selection.children.length} onChange={event => {
          const count = Number(event.target.value);
          update(current => {
            const children = [...current.children.slice(0, count)];
            while (children.length < count) children.push({ age: 6, room: 0 });
            return { ...current, children };
          });
        }}>{Array.from({ length: packageSelectionLimits.children + 1 }, (_, i) => <option key={i}>{i}</option>)}</select></label>
      </div>
      {selection.children.map((child, index) => <div key={index} className="grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-2"><label>Child {index + 1} age<input className={input} type="number" min="0" max={packageSelectionLimits.childAge} value={child.age} onChange={event => { const age = event.target.value === '' ? -1 : Number(event.target.value); update(current => ({ ...current, children: current.children.map((item, i) => i === index ? { ...item, age } : item) })); }} /></label><label>Child {index + 1} room<select className={input} value={child.room} onChange={event => update(current => ({ ...current, children: current.children.map((item, i) => i === index ? { ...item, room: Number(event.target.value) } : item) }))}>{selection.rooms.map((room, i) => <option key={i} value={i}>Room {i + 1}: {sharingName(room.sharing)}</option>)}</select></label></div>)}
      <fieldset><legend className="font-bold">Room mix</legend><div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{packageSharingTypes.filter(type => deal.pricing.sharing[type].enabled && deal.pricing.sharing[type].standard !== undefined).map(type => <label key={type}>{sharingName(type)} rooms<select className={input} value={selection.rooms.filter(room => room.sharing === type).length} onChange={event => changeRoomCount(type, Number(event.target.value))}>{Array.from({ length: packageSelectionLimits.rooms + 1 }, (_, i) => <option key={i}>{i}</option>)}</select></label>)}</div></fieldset>
      <fieldset><legend className="font-bold">Assign travellers to rooms</legend><p className="mt-1 text-sm text-slate-600">Every room must be full and include an adult. Children without a room place share a parent's bed.</p><div className="mt-3 space-y-2">{selection.rooms.map((room, index) => <div className="rounded-lg border p-3" key={index}><div className="grid gap-3 sm:grid-cols-2"><p className="font-semibold">Room {index + 1}: {sharingName(room.sharing)} ({packageSharingPlaces[room.sharing]} {packageSharingPlaces[room.sharing] === 1 ? 'place' : 'places'})</p><label>Adults in room {index + 1}<select className={input} value={room.adults} onChange={event => update(current => ({ ...current, rooms: current.rooms.map((item, i) => i === index ? { ...item, adults: Number(event.target.value) } : item) }))}>{Array.from({ length: packageSelectionLimits.adults + 1 }, (_, i) => <option key={i}>{i}</option>)}</select></label></div><p className="mt-1 text-sm">{selection.children.filter(child => child.room === index).map(child => `Child age ${child.age}${childOccupiesPlace(deal, child.age) ? '' : ' (no room place)'}`).join(' · ') || 'No children assigned'}</p></div>)}</div></fieldset>
      <div aria-live="polite" aria-atomic="true" className="space-y-2 rounded-lg bg-blue-50 p-4 text-sm">
        <p>Places left to assign: {placesLeft(deal, selection)} · Adults left to assign: {selection.adults - assignedAdults}</p>
        {notice && <p className="text-amber-800">{notice}</p>}
        {'error' in quote ? <p className="text-red-700">{quote.error}</p> : <><p>{quote.rooms.length} rooms · {quote.travellers} travellers</p>{quote.rooms.map((room, index) => <p key={index}>Room {index + 1}, {sharingName(room.sharing)}: {room.adults} adults at {money(room.adultPrice)} each ({room.earlyBird ? 'early-bird' : 'standard'}){room.children.map(child => ` · child age ${child.age}: ${money(child.price)}`).join('')} · {money(room.total)}</p>)}<p className="font-bold">Total {money(quote.total)} · Deposit {money(quote.deposit)} · Balance {money(quote.balance)} due {quote.balanceDueDate}</p></>}
      </div>
      {deal.minimumTravellers !== undefined && <p className="text-sm">This departure runs once {deal.minimumTravellers} travellers have booked.</p>}
      <button disabled={'error' in quote} onClick={() => navigate(`/packages/deals/${encodeURIComponent(deal.id)}/checkout?${packageSelectionParams(deal, selection)}`)} className="rounded-lg bg-amber-500 px-4 py-3 font-bold text-slate-900 disabled:cursor-not-allowed disabled:bg-slate-300">Continue to checkout</button>
    </section>
  </main>;
}
