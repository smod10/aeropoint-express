import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { sampleAirlineDeals } from '../../data/airlineDeals';
import { sampleHotelDeals } from '../../data/hotelDeals';
import { samplePackageDeals } from '../../data/packageDeals';
import { homepageDealOffers, type HomepageOffer, type OfferCategory } from '../../utils/homepageDealOffers';

const categories: { id: OfferCategory; label: string; path: string }[] = [
  { id: 'flights', label: 'Flights', path: '/flights' },
  { id: 'hotels', label: 'Hotels', path: '/hotels' },
  { id: 'packages', label: 'Packages', path: '/packages' },
];

const TrendingPackages: React.FC = () => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [activeCategory, setActiveCategory] = useState<OfferCategory>('flights');
  const [offers, setOffers] = useState<Record<OfferCategory, HomepageOffer[]> | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => homepageDealOffers({ airlines: sampleAirlineDeals, hotels: sampleHotelDeals, packages: samplePackageDeals }))
      .then(result => { if (active) setOffers(result); })
      .catch(reason => {
        console.error('Unable to load homepage offers:', reason);
        if (active) setError(true);
      });
    return () => { active = false; };
  }, []);

  const activate = (index: number) => {
    setActiveCategory(categories[index].id);
    scrollRef.current?.scrollTo({ left: 0 });
  };
  const scroll = (direction: 'left' | 'right') => {
    const element = scrollRef.current;
    if (element) element.scrollBy({ left: direction === 'left' ? -element.offsetWidth / 2 : element.offsetWidth / 2, behavior: 'smooth' });
  };
  const category = categories.find(item => item.id === activeCategory)!;

  return <section className="overflow-hidden bg-blue-950 px-4 py-20 sm:px-6 lg:px-8" aria-labelledby="offers-heading">
    <div className="mx-auto max-w-7xl">
      <div className="mb-8">
        <h2 id="offers-heading" className="mb-3 text-3xl font-extrabold text-white md:text-4xl">Special offers</h2>
        <p className="max-w-xl text-base text-blue-200 sm:text-lg">Explore current flight, hotel and package deals.</p>
        <p className="mt-2 text-xs text-blue-200/75">Prices depend on dates and availability. Confirm the final price before booking.</p>
        <div className="mt-5 flex w-full flex-wrap gap-2" role="tablist" aria-label="Offer categories">
          {categories.map((item, index) => <button
            key={item.id} ref={element => { tabRefs.current[index] = element; }} id={`offers-tab-${item.id}`}
            type="button" role="tab" aria-selected={activeCategory === item.id} aria-controls={`offers-panel-${item.id}`}
            tabIndex={activeCategory === item.id ? 0 : -1}
            onClick={() => activate(index)}
            onKeyDown={event => {
              const next = event.key === 'ArrowRight' ? (index + 1) % categories.length : event.key === 'ArrowLeft' ? (index + categories.length - 1) % categories.length : event.key === 'Home' ? 0 : event.key === 'End' ? categories.length - 1 : -1;
              if (next >= 0) { event.preventDefault(); activate(next); tabRefs.current[next]?.focus(); }
            }}
            className={`rounded-full border px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${activeCategory === item.id ? 'border-amber-500 bg-amber-500 text-slate-950' : 'border-white/20 text-blue-100 hover:border-white/50 hover:text-white'}`}
          >{item.label}</button>)}
        </div>
        <div className="mt-6 flex items-center justify-between gap-4 border-t border-white/10 pt-4">
          <Link to={category.path} className="flex items-center font-semibold text-amber-500 transition-colors hover:text-amber-400">View all {category.label.toLowerCase()} <ArrowRight className="ml-2 h-4 w-4" /></Link>
          <div className="flex gap-2">
            <button type="button" aria-label="Scroll offers left" onClick={() => scroll('left')} className="flex h-10 w-10 items-center justify-center rounded-full border border-blue-800 text-blue-200 hover:bg-blue-800 hover:text-white"><ChevronLeft className="h-5 w-5" /></button>
            <button type="button" aria-label="Scroll offers right" onClick={() => scroll('right')} className="flex h-10 w-10 items-center justify-center rounded-full border border-blue-800 text-blue-200 hover:bg-blue-800 hover:text-white"><ChevronRight className="h-5 w-5" /></button>
          </div>
        </div>
      </div>
      {categories.map(item => <div key={item.id} id={`offers-panel-${item.id}`} role="tabpanel" aria-labelledby={`offers-tab-${item.id}`} hidden={activeCategory !== item.id}>
        {activeCategory === item.id && (error ? <p role="status" className="text-blue-100">Offers are temporarily unavailable.</p> :
          !offers ? <p role="status" className="text-blue-100">Loading offers…</p> :
          !offers[item.id].length ? <p role="status" className="text-blue-100">No {item.label.toLowerCase()} offers are currently available.</p> :
          <div ref={scrollRef} className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-6 pt-3 scroll-smooth">
            {offers[item.id].map(offer => <Link key={offer.id} to={offer.href} aria-label={`View ${offer.title} offer`} className="group flex w-[85vw] shrink-0 snap-start flex-col overflow-hidden rounded-2xl bg-white shadow-2xl transition duration-300 hover:-translate-y-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 sm:w-[45vw] lg:w-[calc(25%-0.9375rem)]">
              <div className="relative h-56 overflow-hidden">
                <img src={offer.image || '/images/deal-placeholder.svg'} alt="" onError={event => { if (!event.currentTarget.src.endsWith('/images/deal-placeholder.svg')) event.currentTarget.src = '/images/deal-placeholder.svg'; }} className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <div className="absolute right-4 top-4 rounded-full bg-amber-500 px-3 py-1 text-xs font-bold uppercase text-slate-900">Special offer</div>
                <div className="absolute bottom-4 left-4 flex items-center text-sm font-medium text-white"><MapPin className="mr-1 h-4 w-4 text-amber-500" />{offer.location}</div>
              </div>
              <div className="flex flex-grow flex-col p-4">
                <h3 className="mb-2 line-clamp-2 text-lg font-bold leading-tight text-slate-800 group-hover:text-blue-900">{offer.title}</h3>
                <p className="mb-3 line-clamp-2 text-sm text-slate-500">{offer.detail}</p>
                <div className="mt-auto border-t border-slate-100 pt-3"><span className="mb-0.5 block text-[10px] uppercase tracking-wider text-slate-400">From</span><span className="text-lg font-extrabold text-blue-900">{offer.price}</span></div>
              </div>
            </Link>)}
          </div>)}
      </div>)}
    </div>
  </section>;
};

export default TrendingPackages;
