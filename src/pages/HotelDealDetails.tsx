import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { dayOffset, sampleHotelDeals } from '../data/hotelDeals';
import type { HotelDeal } from '../services/hotelDealsService';
import { formatHotelMoney, type HotelSearch } from '../utils/hotelDealSearch';
import { customerHotelFailureMessage, hotelSelectionLimits, hotelSelectionMessages, hotelSelectionOptions, logHotelConfigurationFailure, parseHotelSelectionParams, readHotelSelection, selectionFailures, selectionInputError, selectionParams, type HotelSelection } from '../utils/hotelDealSelection';
import { notifyDealSelectionChange, useDealSelectionSearch } from '../utils/dealSelectionUrl';
import type { HotelStayFailureReason } from '../utils/hotelStayPricing';
import { ArrowRight, MapPin, ShieldCheck, Star } from 'lucide-react';

export default function HotelDealDetails() {
  const { id } = useParams();
  const deal = sampleHotelDeals.find(item => item.id === id);
  if (!deal) return <main className="mx-auto max-w-5xl px-4 py-32"><p role="alert">This offer is unavailable.</p><a className="mt-4 inline-block underline" href="/hotels">Hotel search</a></main>;
  return <DealDetails key={deal.id} deal={deal} />;
}

function DealDetails({ deal }: { deal: HotelDeal }) {
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = useDealSelectionSearch();
  const today = dayOffset(0);
  const initialSearch = (location.state as { search?: HotelSearch } | null)?.search;
  const initialized = useRef(false);
  const [notice, setNotice] = useState(() => readHotelSelection(deal, new URLSearchParams(location.search), initialSearch, today).notice);
  const params = new URLSearchParams(searchParams);
  const selection = (initialized.current ? parseHotelSelectionParams(params) : undefined)
    ?? readHotelSelection(deal, params, initialSearch, today).selection;

  useLayoutEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const parsed = readHotelSelection(deal, new URLSearchParams(window.location.search), initialSearch, today);
    const canonical = `?${selectionParams(parsed.selection)}`;
    if (window.location.search !== canonical) {
      navigate({ pathname: location.pathname, search: canonical }, { replace: true });
      notifyDealSelectionChange();
    }
  }, [deal, initialSearch, location.pathname, navigate, today]);

  function update(patch: Partial<HotelSelection>) {
    const currentParams = new URLSearchParams(window.location.search);
    const current = parseHotelSelectionParams(currentParams) ?? readHotelSelection(deal, currentParams, initialSearch, today).selection;
    const next = { ...current, ...patch };
    setNotice('');
    const search = `?${selectionParams(next)}`;
    if (search !== window.location.search) {
      navigate({ pathname: location.pathname, search });
      notifyDealSelectionChange();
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

  const cover = deal.hotel.photos.find(photo => photo.id === deal.hotel.coverPhotoId) ?? deal.hotel.photos[0];
  const gallery = deal.hotel.photos.filter(photo => photo !== cover);

  return <div className="bg-slate-50 min-h-screen pt-28 pb-20">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
      <div className="flex justify-between items-end mb-4"><div>
        <div className="flex items-center space-x-2 text-sm text-blue-900 font-bold mb-2">
          {deal.hotel.starRating && <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded uppercase tracking-wider text-[10px]">{deal.hotel.starRating} Stars</span>}
          <span className="flex items-center"><MapPin className="w-4 h-4 mr-1 text-slate-400" />{deal.hotel.location}</span>
        </div>
        <p className="font-bold text-amber-700">Special offer · {deal.title}</p>
        <h1 className="text-3xl md:text-4xl font-extrabold text-blue-950">{deal.hotel.name}</h1>
      </div></div>
      {cover && <div className="grid grid-cols-1 md:grid-cols-4 gap-2 md:gap-4 h-[40vh] md:h-[60vh] rounded-2xl overflow-hidden">
        <div className="md:col-span-3 bg-slate-200 relative overflow-hidden">
          <img src={cover.src} alt={cover.alt} loading="lazy" width="1200" height="800" className="absolute inset-0 w-full h-full object-cover" />
        </div>
        <div className="hidden md:flex flex-col gap-4 h-full">
          {gallery.slice(0, 2).map(photo => <div key={photo.id} className="flex-1 bg-slate-200 relative overflow-hidden rounded-xl"><img src={photo.src} alt={photo.alt} loading="lazy" width="1200" height="800" className="absolute inset-0 w-full h-full object-cover" /></div>)}
        </div>
      </div>}
      {gallery.length > 0 && <details className="mt-4"><summary className="cursor-pointer font-bold text-blue-900">View all photos</summary>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">{gallery.map(photo => <img key={photo.id} src={photo.src} alt={photo.alt} loading="lazy" width="1200" height="800" className="w-full rounded-xl object-cover" />)}</div>
      </details>}
      {deal.isSeed && <p className="mt-2 text-xs text-slate-500">Photos are illustrative and do not show this property.</p>}
    </div>
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row gap-8">
    <main className="w-full lg:w-2/3 space-y-6">
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 md:p-8 space-y-6">
    {deal.hotel.description && <p>{deal.hotel.description}</p>}
    {deal.hotel.amenities.length > 0 && <section><h2 className="text-xl font-bold">Amenities</h2><p>{deal.hotel.amenities.join(' · ')}</p></section>}
    {deal.inclusions.filter(item => item.trim()).length > 0 && <section><h2 className="text-xl font-bold">Included</h2><p>{deal.inclusions.filter(item => item.trim()).join(' · ')}</p></section>}
    <section><h2 className="text-xl font-bold">Cancellation</h2><p>{deal.cancellationPolicy.type === 'non-refundable' ? 'Non-refundable' : `Free cancellation until ${deal.cancellationPolicy.daysBefore} days before arrival`}</p></section>
    {deal.hotel.houseRules && <section><h2 className="text-xl font-bold">House rules</h2><p>{deal.hotel.houseRules}</p></section>}
    </div>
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
    </main>
    <aside className="w-full lg:w-1/3">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl sticky top-24 overflow-hidden p-6 md:p-8">
        <div className="flex justify-between items-start mb-6 border-b border-slate-100 pb-6">
          <div><span className="text-xs text-slate-400 uppercase tracking-wider font-bold block mb-1">Total Stay</span>
            <span className="text-3xl font-black text-blue-950">{available ? formatHotelMoney(deal.currency, available.total) : 'Unavailable'}</span>
          </div>
          {deal.hotel.starRating && <div className="flex items-center bg-slate-100 px-2.5 py-1.5 rounded-lg text-sm font-bold text-slate-700"><Star className="w-4 h-4 text-amber-500 mr-1.5 fill-amber-500" />{deal.hotel.starRating}</div>}
        </div>
        {available && <div className="border border-slate-200 rounded-xl overflow-hidden mb-6">
          <h2 className="bg-slate-50 p-4 font-bold text-slate-800 text-sm">Price Breakdown</h2>
          <div className="p-4 space-y-3 border-t border-slate-100 text-sm">
            {available.rooms.map((room, index) => <div key={index}><strong>Room {index + 1}</strong>{room.nightly.map(night => <p key={night.date}>{night.date}: {formatHotelMoney(deal.currency, night.amount)}{night.free ? ' — free night' : ''}</p>)}</div>)}
            <p>{deal.taxesAndFeesIncluded ? 'Taxes and fees included' : 'Taxes and fees not included'}</p>
          </div>
        </div>}
        <button type="button" disabled={!available} className="w-full bg-amber-500 hover:bg-amber-600 text-slate-900 font-black text-lg py-4 rounded-xl transition-all shadow-lg shadow-amber-500/20 flex justify-center items-center group mb-4 disabled:cursor-not-allowed disabled:opacity-50" onClick={() => navigate(`/hotels/deals/${deal.id}/checkout?${selectionParams(selection)}`, { state: { search, roomTypeId: selection.roomType, mealPlan: selection.mealPlan } })}>Continue to checkout <ArrowRight className="w-5 h-5 ml-2" /></button>
        <div className="flex items-center justify-center text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 py-2.5 rounded-xl"><ShieldCheck className="w-4 h-4 mr-2" />Secure Booking</div>
      </div>
    </aside>
    </div>
  </div>;
}
