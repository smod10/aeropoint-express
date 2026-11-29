import React, { useState } from 'react';
import { Filter, Search, ChevronDown, X, MapPin } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import HotelCard from '../components/hotels/HotelCard';
import HotelsForm from '../components/BookingWidget/HotelsForm';
import { dayOffset, sampleHotelDeals } from '../data/hotelDeals';
import { filterHotelMatches, formatHotelMoney, hotelMatchUrl, hotelPricePerRoomNight, matchHotelDeal, type HotelSearch, type HotelSort } from '../utils/hotelDealSearch';
import { selectionInputError } from '../utils/hotelDealSelection';

const HotelSearchResults: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as (Partial<HotelSearch> & { notice?: string }) | null;
  const search = state && typeof state.destination === 'string' && typeof state.checkInDate === 'string' &&
    typeof state.checkOutDate === 'string' && typeof state.rooms === 'number' && typeof state.adults === 'number' &&
    typeof state.children === 'number' ? state as HotelSearch : null;
  const today = dayOffset(0);
  const searchError = search ? selectionInputError({ checkIn: search.checkInDate, checkOut: search.checkOutDate, adults: search.adults, children: search.children, rooms: search.rooms, roomType: '', mealPlan: 'room-only' }, today) : undefined;
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const matches = search && !searchError ? sampleHotelDeals.flatMap(deal => {
    const matches = matchHotelDeal(deal, search, today);
    return matches.length ? [matches[0]] : [];
  }) : [];
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState<HotelSort>('price-low');
  const [currency, setCurrency] = useState('all');
  const currencies = [...new Set(matches.map(match => match.deal.currency))].sort();
  const selectedCurrency = currencies.includes(currency) ? currency : 'all';
  const mixedCurrencies = selectedCurrency === 'all' && currencies.length > 1;
  const currencyMatches = selectedCurrency === 'all' ? matches : matches.filter(match => match.deal.currency === selectedCurrency);
  const deals = filterHotelMatches(currencyMatches, selectedAmenities, mixedCurrencies || minPrice === '' ? undefined : Number(minPrice), mixedCurrencies || maxPrice === '' ? undefined : Number(maxPrice), mixedCurrencies ? 'name' : sort);
  const amenities = [...new Set([...selectedAmenities, ...(search ? matches.map(match => match.deal) : sampleHotelDeals).flatMap(deal => deal.hotel.amenities)])].sort();

  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [showMobileSearchModal, setShowMobileSearchModal] = useState(false);
  const [showDesktopModifyForm, setShowDesktopModifyForm] = useState(false);

  // Filter States
  const [openFilters, setOpenFilters] = useState({
    price: true,
    amenities: true,
  });

  const toggleFilter = (filterKey: keyof typeof openFilters) => {
    setOpenFilters((prev) => ({ ...prev, [filterKey]: !prev[filterKey] }));
  };

  return (
    <div className="bg-slate-50 min-h-screen pb-20">
      {/* Modification Header */}
      <div className="bg-blue-950 text-white pt-28 pb-6 shadow-md relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-center gap-4">
          {/* Desktop Header */}
          <div className="hidden md:flex items-center space-x-4 cursor-pointer hover:text-amber-500 transition-colors" onClick={() => setShowDesktopModifyForm(!showDesktopModifyForm)}>
            <div className="p-3 bg-white/10 rounded-xl"><MapPin className="w-6 h-6 text-amber-500" /></div>
            <div>
              <div className="text-2xl font-black tracking-tight">{search?.destination || 'Hotel search'}</div>
              <div className="text-xs text-blue-200">{search ? `${search.checkInDate} – ${search.checkOutDate} • ${search.adults + search.children} guests, ${search.rooms} rooms` : 'Choose dates and guests to see offers'}</div>
            </div>
          </div>

          {state?.notice && <p role="status" className="mx-auto max-w-7xl px-4 pt-4 text-amber-800">{state.notice}</p>}
          {searchError && <p role="alert" className="mx-auto max-w-7xl px-4 pt-4 text-red-700">{searchError} Modify your search to continue.</p>}
          {!search && <div className="mx-auto max-w-7xl px-4 pt-6"><HotelsForm /></div>}

          <button onClick={() => setShowDesktopModifyForm(!showDesktopModifyForm)} className="hidden md:flex bg-amber-500 hover:bg-amber-400 text-blue-950 px-6 py-2.5 rounded-lg font-bold transition-colors shadow-lg items-center">
            <Search className="w-4 h-4 mr-2" /> Modify Search
          </button>

          {/* Mobile Search Header */}
          <div className="flex flex-col md:hidden gap-3 w-full items-center">
            <button onClick={() => setShowMobileSearchModal(true)} className="font-bold text-xl tracking-wide hover:text-amber-500 transition-colors truncate w-full text-center">
              {search?.destination || 'Hotel search'}
            </button>

            <div className="flex flex-row items-center justify-center gap-2 w-full max-w-sm">
              <button onClick={() => setShowMobileSearchModal(true)} className="flex-1 bg-white/10 px-3 py-2.5 rounded-lg border border-white/20 text-xs text-white text-center font-bold truncate transition-colors hover:bg-white/20">
                {search ? `${search.checkInDate} – ${search.checkOutDate}` : 'Choose dates'}
              </button>
              <button onClick={() => setShowMobileSearchModal(true)} className="flex-1 bg-white/10 px-3 py-2.5 rounded-lg border border-white/20 text-xs text-white text-center font-bold truncate transition-colors hover:bg-white/20">
                {search ? `${search.adults + search.children} guests, ${search.rooms} rooms` : 'Choose guests'}
              </button>
              <button onClick={() => setShowMobileSearchModal(true)} className="bg-amber-500 hover:bg-amber-400 text-blue-950 p-2.5 rounded-lg shrink-0 flex items-center justify-center shadow-lg transition-colors">
                <Search className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Desktop Modify Form Expansion */}
      {showDesktopModifyForm && (
        <div className="hidden md:block bg-blue-900/5 border-b border-slate-200 w-full relative z-0 pb-6 shadow-inner animate-fade-in">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
            <div className="bg-white rounded-2xl shadow-xl p-6 border border-slate-100">
              <HotelsForm initialSearch={search} onSearch={() => setShowDesktopModifyForm(false)} />
            </div>
          </div>
        </div>
      )}

      {/* Mobile Modify Form Modal */}
      {showMobileSearchModal && (
        <div className="md:hidden fixed inset-0 z-50 flex items-start justify-center pt-20 bg-blue-950/80 backdrop-blur-sm px-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 relative animate-fade-in max-h-[85vh] overflow-y-auto">
            <button onClick={() => setShowMobileSearchModal(false)} className="absolute top-4 right-4 p-2 bg-slate-100 rounded-full hover:bg-slate-200 text-slate-500 z-10">
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-xl font-black text-blue-950 mb-6">Modify Search</h2>
            <HotelsForm initialSearch={search} onSearch={() => setShowMobileSearchModal(false)} />
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4 lg:mt-8 flex flex-col lg:flex-row gap-4 lg:gap-8">
        {/* Sidebar Filters */}
        <aside className="w-full lg:w-[30%] shrink-0">
          <div className="sticky top-24 space-y-4 lg:space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 lg:p-6 shadow-sm">
              <div
                className="flex items-center justify-between cursor-pointer lg:cursor-default"
                onClick={() => setIsMobileFilterOpen(!isMobileFilterOpen)}
              >
                <h3 className="text-base md:text-lg font-black text-blue-950 flex items-center m-0 leading-none">
                  <Filter className="w-4 h-4 md:w-5 md:h-5 mr-2 text-amber-500" /> Filters
                </h3>
                <div className="flex items-center gap-4">
                  <button className="text-xs md:text-sm text-blue-600 font-bold hover:underline" onClick={(e) => { e.stopPropagation(); setSelectedAmenities([]); setMinPrice(''); setMaxPrice(''); setSort('price-low'); setCurrency('all'); }}>Reset</button>
                  <ChevronDown className={`w-5 h-5 text-slate-500 lg:hidden transform transition-transform ${isMobileFilterOpen ? 'rotate-180' : ''}`} />
                </div>
              </div>

              <div className={`${isMobileFilterOpen ? 'block' : 'hidden'} lg:block pt-5 mt-5 border-t border-slate-100`}>
                {/* Price Accordion */}
                <div className="mb-6 border-b border-slate-100 pb-6">
                  <div className="flex justify-between items-center cursor-pointer group" onClick={() => toggleFilter('price')}>
                    <h4 className="font-bold text-slate-800 text-sm uppercase tracking-wider">Price (Per Night)</h4>
                    <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${openFilters.price ? 'rotate-180' : ''}`} />
                  </div>
                  {openFilters.price && (
                    <div className="mt-4 animate-fade-in">
                      <p className="mb-2 text-xs text-slate-500">Average per room per night for your stay</p>
                      {currencies.length > 1 && <label className="mb-2 block text-sm">Currency<select aria-label="Currency" value={selectedCurrency} onChange={event => setCurrency(event.target.value)} className="mt-1 w-full rounded border p-2"><option value="all">All currencies</option>{currencies.map(code => <option key={code} value={code}>{code}</option>)}</select></label>}
                      {mixedCurrencies && <p className="mb-2 text-xs text-slate-600">Select one currency to compare prices; exchange rates are not applied.</p>}
                      <label className="block text-sm">Minimum price ({selectedCurrency === 'all' ? currencies.length === 1 ? currencies[0] : 'selected currency' : selectedCurrency})<input disabled={mixedCurrencies} type="number" min="0" value={minPrice} onChange={event => setMinPrice(event.target.value)} className="mt-1 w-full rounded border p-2 disabled:bg-slate-100" /></label>
                      <label className="mt-2 block text-sm">Maximum price ({selectedCurrency === 'all' ? currencies.length === 1 ? currencies[0] : 'selected currency' : selectedCurrency})<input disabled={mixedCurrencies} type="number" min="0" value={maxPrice} onChange={event => setMaxPrice(event.target.value)} className="mt-1 w-full rounded border p-2 disabled:bg-slate-100" /></label>
                    </div>
                  )}
                </div>

                {/* Amenities */}
                <div className="mb-2">
                  <div className="flex justify-between items-center cursor-pointer group" onClick={() => toggleFilter('amenities')}>
                    <h4 className="font-bold text-slate-800 text-sm uppercase tracking-wider">Amenities</h4>
                    <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${openFilters.amenities ? 'rotate-180' : ''}`} />
                  </div>
                  {openFilters.amenities && (
                    <div className="space-y-3 mt-4 animate-fade-in">
                      {amenities.map((item, i) => (
                        <label key={i} className="flex items-center space-x-3 cursor-pointer group">
                          <input type="checkbox" checked={selectedAmenities.includes(item)} onChange={event => setSelectedAmenities(previous => event.target.checked ? [...previous, item] : previous.filter(value => value !== item))} className="w-4 h-4 text-blue-900 rounded border-slate-300 focus:ring-blue-900" />
                          <span className="text-slate-600 text-sm font-semibold group-hover:text-blue-900 flex-1">{item}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Results Main Area */}
        <main aria-label="Hotel results" className="w-full lg:flex-1">
          <label className="mb-4 block rounded-xl border bg-white p-4 text-sm font-bold">Sort by
            <select className="ml-3 rounded border p-2 font-normal" value={mixedCurrencies ? 'name' : sort} onChange={event => setSort(event.target.value as HotelSort)}>
              <option disabled={mixedCurrencies} value="price-low">Price: low to high</option><option disabled={mixedCurrencies} value="price-high">Price: high to low</option><option value="name">Name</option>
            </select>
            {mixedCurrencies && <span className="mt-2 block font-normal">Select one currency in Filters to compare prices.</span>}
          </label>

          <div className="flex justify-between items-center mb-4 pb-4 px-2">
            <h2 aria-live="polite" className="text-lg font-bold text-slate-700">Hotel results · {deals.length} special {deals.length === 1 ? 'offer' : 'offers'}</h2>
          </div>

          {/* Render Hotel Cards */}
          <div>
            {deals.map(match => <HotelCard key={match.deal.id} id={match.deal.id} name={match.deal.hotel.name}
              location={match.deal.hotel.location}
              pricePerNight={formatHotelMoney(match.deal.currency, hotelPricePerRoomNight(match))}
              totalPrice={formatHotelMoney(match.deal.currency, match.total)}
              image={match.deal.hotel.photos.find(photo => photo.id === match.deal.hotel.coverPhotoId)?.src || ''}
              amenities={match.deal.hotel.amenities} specialOffer stayLabel={`Price for ${match.nights} nights`}
              cancellationText={match.deal.cancellationPolicy.type === 'free-until' ? `Free cancellation until ${match.deal.cancellationPolicy.daysBefore} days before` : undefined}
              onBookNow={() => navigate(hotelMatchUrl(match))} />)}
            {search && !deals.length && <p role="status" className="rounded-xl border bg-white p-5">No hotels match this search and filters.</p>}
          </div>
        </main>
      </div>
    </div>
  );
};

export default HotelSearchResults;