import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { sampleAirlineDeals } from '../../data/airlineDeals';
import { sampleHotelDeals } from '../../data/hotelDeals';
import { samplePackageDeals } from '../../data/packageDeals';
import { homepageDealOffers, type HomepageOffer, type OfferCategory } from '../../utils/homepageDealOffers';

const TrendingPackages: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState<OfferCategory>('flights');
  const [offers, setOffers] = useState<Record<OfferCategory, HomepageOffer[]> | null>(null);
  const [error, setError] = useState(false);
  const [start, setStart] = useState(0);
  const [visible, setVisible] = useState(() => window.innerWidth >= 1024 ? 4 : window.innerWidth >= 640 ? 2 : 1);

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

  useEffect(() => {
    const resize = () => setVisible(window.innerWidth >= 1024 ? 4 : window.innerWidth >= 640 ? 2 : 1);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  const cards = offers?.[activeCategory] ?? [];
  const first = Math.min(start, Math.max(0, cards.length - visible));
  const sectionTitle = activeCategory === 'packages' ? 'Tours' : activeCategory === 'flights' ? 'Flight Offers' : 'Stay Offers';
  const sectionDescription = activeCategory === 'packages'
    ? 'Discover our handpicked holiday and pilgrimage tours designed for comfort and memorable moments.'
    : activeCategory === 'flights'
      ? 'Explore featured routes and fares from destinations across the region and around the world.'
      : 'Browse featured stays in popular destinations and find the right base for your trip.';

  return (
    <section className="py-20 bg-blue-950 px-4 sm:px-6 lg:px-8 overflow-hidden">
      <style>{`
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <div className="text-left">
            <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-3">{sectionTitle}</h2>
            <p className="text-blue-200 max-w-xl text-base sm:text-lg">{sectionDescription}</p>
            {activeCategory !== 'packages' && <p className="mt-2 text-xs text-blue-200/75">Displayed prices are indicative. Confirm dates, availability, and final supplier pricing before booking.</p>}
          </div>
          <div className="mt-5 flex w-full flex-wrap gap-2" role="group" aria-label="Choose featured offers">
            {([
              { id: 'packages', label: 'Tours' },
              { id: 'flights', label: 'Flight offers' },
              { id: 'hotels', label: 'Stays' },
            ] as const).map(category => (
              <button key={category.id} type="button" aria-pressed={activeCategory === category.id}
                onClick={() => { setActiveCategory(category.id); setStart(0); }}
                className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${activeCategory === category.id ? 'border-amber-500 bg-amber-500 text-slate-950' : 'border-white/20 text-blue-100 hover:border-white/50 hover:text-white'}`}>
                {category.label}
              </button>
            ))}
          </div>
          <div className="mt-6 flex items-center justify-between gap-4 border-t border-white/10 pt-4">
            <Link to={activeCategory === 'packages' ? '/packages' : activeCategory === 'flights' ? '/flights' : '/hotels'} className="text-amber-500 font-semibold flex items-center hover:text-amber-400 transition-colors">
              View All {activeCategory === 'packages' ? 'tours' : activeCategory === 'flights' ? 'flights' : 'stays'} <ArrowRight className="w-4 h-4 ml-2" />
            </Link>
            <div className="flex gap-2">
              <button type="button" aria-label="Scroll curated experiences left" disabled={first === 0} onClick={() => setStart(Math.max(0, first - 1))} className="w-10 h-10 rounded-full border border-blue-800 flex items-center justify-center text-blue-200 hover:bg-blue-800 hover:text-white transition-colors disabled:opacity-50">
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button type="button" aria-label="Scroll curated experiences right" disabled={first + visible >= cards.length} onClick={() => setStart(first + 1)} className="w-10 h-10 rounded-full border border-blue-800 flex items-center justify-center text-blue-200 hover:bg-blue-800 hover:text-white transition-colors disabled:opacity-50">
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
        {error ? <p role="status" className="text-blue-100">Offers are temporarily unavailable.</p> :
          !offers ? <p role="status" className="text-blue-100">Loading offers…</p> :
          !cards.length ? <p role="status" className="text-blue-100">No offers are currently available.</p> :
          <div className="flex gap-5 pb-6 pt-3 overflow-x-auto hide-scrollbar scroll-smooth" aria-live="polite">
            {cards.slice(first, first + visible).map(offer => (
              <Link key={offer.id} to={offer.href} aria-label={`View ${offer.title} ${activeCategory === 'packages' ? 'tour details' : 'offer'}`}
                className="bg-white rounded-2xl overflow-hidden shadow-2xl group flex flex-col shrink-0 w-full sm:w-[calc(50%-0.625rem)] lg:w-[calc(25%-0.9375rem)] transform transition duration-300 hover:-translate-y-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400">
                <div className="relative h-56 overflow-hidden">
                  <img src={offer.image || '/images/deal-placeholder.svg'} alt="" loading="lazy" width="1200" height="800" onError={event => { if (!event.currentTarget.src.endsWith('/images/deal-placeholder.svg')) event.currentTarget.src = '/images/deal-placeholder.svg'; }} className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  <div className="absolute top-4 right-4 bg-amber-500 text-slate-900 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wide">Special offer</div>
                  <div className="absolute bottom-4 left-4 text-white">
                    <div className="flex items-center text-sm font-medium mb-1"><MapPin className="w-4 h-4 mr-1 text-amber-500" /> {offer.location}</div>
                  </div>
                </div>
                <div className="p-4 flex flex-col flex-grow">
                  <div className="flex justify-between items-start mb-2"><h3 className="text-lg font-bold text-slate-800 leading-tight group-hover:text-blue-900 transition-colors line-clamp-2">{offer.title}</h3></div>
                  {activeCategory !== 'packages' && <div className="flex items-center gap-2 bg-slate-100 px-2 py-1 rounded text-xs font-bold text-slate-700 w-max mb-3">{activeCategory === 'flights' ? 'Featured flight offer' : 'Featured stay'}</div>}
                  <p className="text-slate-500 text-sm mb-3 line-clamp-2">{offer.detail}</p>
                  <div className="flex justify-between items-center pt-3 border-t border-slate-100"><div><span className="text-[10px] text-slate-400 uppercase tracking-wider block mb-0.5">Starting from</span><span className="text-lg font-extrabold text-blue-900">{offer.price}</span></div></div>
                </div>
              </Link>
            ))}
          </div>}
      </div>
    </section>
  );
};

export default TrendingPackages;
