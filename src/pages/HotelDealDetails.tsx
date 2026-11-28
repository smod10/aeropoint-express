import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { dayOffset, sampleHotelDeals } from '../data/hotelDeals';
import type { HotelDeal } from '../services/hotelDealsService';
import { formatHotelMoney, type HotelSearch } from '../utils/hotelDealSearch';
import { customerHotelFailureMessage, hotelSelectionLimits, hotelSelectionMessages, hotelSelectionOptions, logHotelConfigurationFailure, readHotelSelection, selectionFailures, selectionInputError, selectionParams, type HotelSelection } from '../utils/hotelDealSelection';
import type { HotelStayFailureReason } from '../utils/hotelStayPricing';

export default function HotelDealDetails() {
  const { id } = useParams();
  const deal = sampleHotelDeals.find(item => item.id === id);
  if (!deal) return <main className="mx-auto max-w-5xl px-4 py-32"><p role="alert">This offer is unavailable.</p><a className="mt-4 inline-block underline" href="/hotels">Hotel search</a></main>;
  return <DealDetails key={deal.id} deal={deal} />;
}

function DealDetails({ deal }: { deal: HotelDeal }) {
  const navigate = useNavigate();
  const location = useLocation();
  const today = dayOffset(0);
  const initialSearch = (location.state as { search?: HotelSearch } | null)?.search;
  const [initial] = useState(() => readHotelSelection(deal, new URLSearchParams(location.search), initialSearch, today));
  const [selection, setSelection] = useState(initial.selection);
  const [notice, setNotice] = useState(initial.notice);
  const processedKey = useRef<string | null>(null);
  const pendingSearch = useRef<string | null>(null);

  useEffect(() => {
    function restoreHistorySelection() {
      pendingSearch.current = null;
      processedKey.current = null;
      const state = window.history.state?.usr as { search?: HotelSearch } | undefined;
      const parsed = readHotelSelection(deal, new URLSearchParams(window.location.search), state?.search, today);
      setSelection(parsed.selection);
      setNotice(parsed.notice);
    }
    window.addEventListener('popstate', restoreHistorySelection);
    return () => window.removeEventListener('popstate', restoreHistorySelection);
  }, [deal, today]);

  useEffect(() => {
    if (processedKey.current === location.key) return;
    processedKey.current = location.key;
    if (pendingSearch.current === location.search) {
      pendingSearch.current = null;
      return;
    }
    pendingSearch.current = null;
    const parsed = readHotelSelection(deal, new URLSearchParams(location.search), (location.state as { search?: HotelSearch } | null)?.search, today);
    setSelection(parsed.selection);
    setNotice(parsed.notice);
    const canonical = `?${selectionParams(parsed.selection)}`;
    if (location.search !== canonical) {
      pendingSearch.current = canonical;
      navigate({ pathname: location.pathname, search: canonical }, { replace: true });
    }
  }, [deal, location.key, location.pathname, location.search, location.state, navigate, today]);

  function update(patch: Partial<HotelSelection>) {
    const next = { ...selection, ...patch };
    setSelection(next);
    setNotice('');
    const search = `?${selectionParams(next)}`;
    if (search !== location.search) {
      processedKey.current = null;
      pendingSearch.current = search;
      navigate({ pathname: location.pathname, search });
    }
  }

  const options = useMemo(() => hotelSelectionOptions(deal, selection, today), [deal, selection, today]);
  useEffect(() => {
    for (const option of options) {
      if (option.result && 'reason' in option.result) logHotelConfigurationFailure(deal.id, option.room.id, option.result.reason);
    }
  }, [deal.id, options]);
  const inputError = selectionInputError(selection, today);
  const selected = options.find(option => option.room.id === selection.roomType && option.mealPlan === selection.mealPlan);
  const selectedResult = selected?.result;
  const available = selectedResult && !('error' in selectedResult) ? selectedResult : undefined;
  const anyAvailable = options.some(option => option.result && !('error' in option.result));
  const failures = !inputError && !anyAvailable ? selectionFailures(deal, selection, today, options) : [];
  const reasonText = (reason: HotelStayFailureReason & { roomName?: string }) => {
    const message = customerHotelFailureMessage(reason);
    return reason.roomName && message !== hotelSelectionMessages.unavailable ? `${reason.roomName}: ${message}` : message;
  };
  const primaryReason = inputError ?? (!anyAvailable ? failures[0] ? reasonText(failures[0]) : hotelSelectionMessages.noOptions : selectedResult && 'reason' in selectedResult ? reasonText({ ...selectedResult.reason, roomName: selected.room.name }) : !available ? hotelSelectionMessages.noOptions : '');
  const otherReasons = !inputError && !anyAvailable ? failures.filter((reason, index) => reasonText(reason) !== primaryReason && failures.findIndex(item => reasonText(item) === reasonText(reason)) === index) : [];
  const search: HotelSearch = {
    destination: deal.hotel.location, checkInDate: selection.checkIn, checkOutDate: selection.checkOut,
    rooms: selection.rooms, adults: selection.adults, children: selection.children,
  };
  const numberOptions = (min: number, max: number) => Array.from({ length: max - min + 1 }, (_, index) => min + index);
  const inputClass = 'mt-1 w-full rounded-lg border border-slate-400 bg-white px-3 py-2';

  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-28">
    <div><p className="font-bold text-amber-700">Special offer · {deal.title}</p><h1 className="text-3xl font-bold text-blue-950">{deal.hotel.name}</h1><p>{deal.hotel.location}</p></div>
    {deal.hotel.photos.length > 0 && <div className="flex snap-x gap-3 overflow-x-auto">{deal.hotel.photos.map(photo => <img className="h-56 w-80 shrink-0 snap-start rounded-xl object-cover" key={photo.id} src={photo.src} alt={photo.alt} />)}</div>}
    {deal.hotel.description && <p>{deal.hotel.description}</p>}
    {deal.hotel.amenities.length > 0 && <section><h2 className="text-xl font-bold">Amenities</h2><p>{deal.hotel.amenities.join(' · ')}</p></section>}
    {deal.inclusions.filter(item => item.trim()).length > 0 && <section><h2 className="text-xl font-bold">Included</h2><p>{deal.inclusions.filter(item => item.trim()).join(' · ')}</p></section>}
    <section><h2 className="text-xl font-bold">Cancellation</h2><p>{deal.cancellationPolicy.type === 'non-refundable' ? 'Non-refundable' : `Free cancellation until ${deal.cancellationPolicy.daysBefore} days before arrival`}</p></section>
    {deal.hotel.houseRules && <section><h2 className="text-xl font-bold">House rules</h2><p>{deal.hotel.houseRules}</p></section>}
    <section className="rounded-xl border bg-white p-5">
      <h2 className="text-xl font-bold">Your stay</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label>Check-in<input className={inputClass} type="date" min={today} value={selection.checkIn} onChange={event => update({ checkIn: event.target.value })} /></label>
        <label>Check-out<input className={inputClass} type="date" min={selection.checkIn || today} value={selection.checkOut} onChange={event => update({ checkOut: event.target.value })} /></label>
        <label>Adults<select className={inputClass} value={selection.adults} onChange={event => update({ adults: Number(event.target.value) })}>{numberOptions(1, hotelSelectionLimits.adults).map(value => <option key={value} value={value}>{value}</option>)}</select></label>
        <label>Children<select className={inputClass} value={selection.children} onChange={event => update({ children: Number(event.target.value) })}>{numberOptions(0, hotelSelectionLimits.children).map(value => <option key={value} value={value}>{value}</option>)}</select></label>
        <label>Rooms<select className={inputClass} value={selection.rooms} onChange={event => update({ rooms: Number(event.target.value) })}>{numberOptions(1, hotelSelectionLimits.rooms).map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      </div>
      <div aria-live="polite" aria-atomic="true" className="mt-3">
        {notice && <p className="text-amber-800">{notice}</p>}
        {primaryReason && <p className="text-red-700">{primaryReason}</p>}
      </div>
      {otherReasons.length > 0 && <details className="mt-2 text-sm"><summary>Other availability details</summary><ul className="list-disc pl-5">{otherReasons.map(reason => <li key={`${reason.code}-${reason.roomName ?? ''}-${reason.message}`}>{reasonText(reason)}</li>)}</ul></details>}
    </section>
    <section><h2 className="text-xl font-bold">Room types and meal plans</h2><div className="mt-4 space-y-4">{deal.roomTypes.map(room => {
      const roomOptions = options.filter(option => option.room.id === room.id);
      return <article key={room.id} className="rounded-xl border bg-white p-5"><h3 className="font-bold">{room.name}</h3>
        {room.description && <p>{room.description}</p>}{room.bedType && <p>{room.bedType}</p>}
        {room.maxGuests && <p>Maximum {room.maxGuests} guests per room</p>}
        {roomOptions.length === 0 && <p className="mt-3">No meal plans are currently offered for this room.</p>}
        <div className="mt-3 space-y-3">{roomOptions.map(option => {
          const result = option.result;
          const quote = result && !('error' in result) ? result : undefined;
          const isSelected = room.id === selection.roomType && option.mealPlan === selection.mealPlan;
          return <div key={option.mealPlan} className="rounded-lg border p-3">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-bold capitalize">{option.mealPlan.replaceAll('-', ' ')}</p><p>{quote ? `Available · Total: ${formatHotelMoney(deal.currency, quote.total)}` : 'Unavailable for this stay'}</p></div>
              <button type="button" aria-label={`${isSelected ? 'Selected' : 'Select'} ${room.name}, ${option.mealPlan.replaceAll('-', ' ')}`} aria-pressed={isSelected} className={`rounded-lg px-4 py-2 font-bold ${isSelected ? 'bg-blue-950 text-white' : 'border border-blue-950 text-blue-950'}`} onClick={() => update({ roomType: room.id, mealPlan: option.mealPlan })}>{isSelected ? 'Selected' : 'Select room'}</button>
            </div>
            {isSelected && quote && <div className="mt-3 text-sm">{quote.rooms.map((roomQuote, index) => <div key={index} className="mt-2"><strong>Room {index + 1}: {roomQuote.adults} adults, {roomQuote.children} children</strong>{roomQuote.nightly.map(night => <p key={night.date}>{night.date}: {formatHotelMoney(deal.currency, night.amount)}{night.free ? ' — free night' : ''}</p>)}</div>)}<p className="mt-2 font-bold">Total: {formatHotelMoney(deal.currency, quote.total)}</p><p>{deal.taxesAndFeesIncluded ? 'Taxes and fees included' : 'Taxes and fees not included'}</p></div>}
          </div>;
        })}</div>
      </article>;
    })}</div></section>
    <button type="button" disabled={!available} className="rounded-lg bg-amber-500 px-5 py-3 font-bold disabled:cursor-not-allowed disabled:opacity-50" onClick={() => navigate(`/hotels/deals/${deal.id}/checkout?${selectionParams(selection)}`, { state: { search, roomTypeId: selection.roomType, mealPlan: selection.mealPlan } })}>Continue to checkout</button>
  </main>;
}
