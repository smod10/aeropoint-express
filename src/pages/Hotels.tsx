import React, { useState, useRef, useMemo } from 'react';
import { ChevronDown, MapPin, ShieldCheck, CheckCircle2, ChevronLeft, ChevronRight, Hotel } from 'lucide-react';
import HotelsForm from '../components/BookingWidget/HotelsForm';
import { imageFallbacks } from '../utils/imageFallbacks';
import { Link } from 'react-router-dom';
import { dayOffset, sampleHotelDeals } from '../data/hotelDeals';
import { offsetDate } from '../seeds/dealSeeds';
import { formatHotelMoney, hotelMatchUrl, hotelPricePerRoomNight, suggestedHotelStay } from '../utils/hotelDealSearch';

const HotelFAQs: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  
  const faqs = [
    { q: "What is the cancellation policy for a stay?", a: "Cancellation policies vary by property and room type. Most of our partners offer free cancellation up to 24 or 48 hours before check-in. You can view the specific policy on the checkout page before confirming." },
    { q: "Are taxes and fees included in the price?", a: "Yes, the total price shown on our checkout page includes all standard taxes and booking fees. Please note that some cities may charge a local 'city tax' directly at the property." },
    { q: "Can I request an early check-in or late check-out?", a: "You can add special requests during checkout. Requests are subject to hotel confirmation." },
    { q: "Do you offer 'Book Now, Pay Later' options?", a: "Many property partners offer 'Pay at Property' options. Look for that badge when selecting your room." }
  ];

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mt-24">
      <h2 className="text-2xl md:text-3xl font-extrabold text-blue-950 mb-8 text-center">Frequently Asked Questions</h2>
      <div className="space-y-4">
        {faqs.map((faq, idx) => (
          <div key={idx} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
            <button onClick={() => setOpenIndex(openIndex === idx ? null : idx)} className="w-full flex justify-between items-center p-6 text-left focus:outline-none">
              <span className="font-bold text-slate-800">{faq.q}</span>
              <ChevronDown className={`w-5 h-5 text-slate-500 transform transition-transform duration-300 ${openIndex === idx ? 'rotate-180' : ''}`} />
            </button>
            <div className={`overflow-hidden transition-all duration-300 ${openIndex === idx ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'}`}>
              <div className="p-6 pt-0 text-slate-600 border-t border-slate-100 bg-slate-50">{faq.a}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

const Hotels: React.FC = () => {
  const trendingHotels = useMemo(() => {
    const today = dayOffset(0);
    return sampleHotelDeals.flatMap(deal => {
      const match = suggestedHotelStay(deal, today, days => offsetDate(today, days));
      return match ? [match] : [];
    });
  }, []);

  const scrollRef = useRef<HTMLDivElement>(null);
  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const { current } = scrollRef;
      const scrollAmount = direction === 'left' ? -current.offsetWidth : current.offsetWidth;
      current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen pb-20">
      <style>{`
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      {/* Page Header */}
      <div className="bg-blue-950 pt-32 pb-24 px-4 sm:px-6 lg:px-8 text-center relative overflow-hidden">
        <div className="absolute inset-0 opacity-20 bg-[url('/images/owner/Hotels/fronts/pexels-introspectivedsgn-4135619.webp')] bg-cover bg-center"></div>
        <div className="relative z-10 max-w-3xl mx-auto">
          <h1 className="text-3xl md:text-5xl font-extrabold text-white mb-4 tracking-tight">Find Your Perfect Hotel</h1>
          <p className="text-blue-200 text-lg">Compare hotels, resorts, and villas worldwide.</p>
        </div>
      </div>

      {/* Search Form */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative z-20 -mt-16">
        <div className="bg-white rounded-2xl shadow-xl p-4 md:p-6 border border-slate-100">
           <HotelsForm />
        </div>
      </div>

      {/* Trust Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-24">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 flex items-start space-x-4 shadow-sm">
            <div className="flex-shrink-0 bg-blue-50 p-3 rounded-xl text-blue-900"><ShieldCheck className="w-6 h-6" /></div>
            <div>
              <h3 className="font-bold text-slate-800 mb-1">Price Match Guarantee</h3>
              <p className="text-sm text-slate-500 leading-relaxed">Find a lower price online? We'll match it and refund the difference.</p>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-6 flex items-start space-x-4 shadow-sm">
            <div className="flex-shrink-0 bg-blue-50 p-3 rounded-xl text-blue-900"><CheckCircle2 className="w-6 h-6" /></div>
            <div>
              <h3 className="font-bold text-slate-800 mb-1">Free Cancellation</h3>
              <p className="text-sm text-slate-500 leading-relaxed">Plans change. Look for rooms with free cancellation for ultimate flexibility.</p>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-6 flex items-start space-x-4 shadow-sm">
            <div className="flex-shrink-0 bg-blue-50 p-3 rounded-xl text-blue-900"><Hotel className="w-6 h-6" /></div>
            <div>
              <h3 className="font-bold text-slate-800 mb-1">Explore Hotels</h3>
              <p className="text-sm text-slate-500 leading-relaxed">Explore stays in destinations around the world.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Trending Hotels Slider */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-24 overflow-hidden">
        <div className="flex justify-between items-end mb-8">
          <div>
            <h2 className="text-2xl md:text-3xl font-extrabold text-blue-950 mb-2">Hotel offers</h2>
            <p className="text-slate-500">Explore available stays in popular destinations.</p>
          </div>
          <div className="hidden md:flex gap-2">
            <button onClick={() => scroll('left')} className="w-10 h-10 rounded-full border border-slate-200 flex items-center justify-center hover:bg-blue-900 hover:text-white transition-colors"><ChevronLeft className="w-5 h-5" /></button>
            <button onClick={() => scroll('right')} className="w-10 h-10 rounded-full border border-slate-200 flex items-center justify-center hover:bg-blue-900 hover:text-white transition-colors"><ChevronRight className="w-5 h-5" /></button>
          </div>
        </div>

        <div ref={scrollRef} className="flex overflow-x-auto gap-4 md:gap-6 pb-8 pt-4 snap-x snap-mandatory hide-scrollbar scroll-smooth">
          {trendingHotels.map((match) => (
            <Link
              key={match.deal.id}
              to={hotelMatchUrl(match)}
              aria-label={`${match.deal.hotel.name}, ${match.deal.hotel.location}`}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-xl transition-all cursor-pointer group overflow-hidden flex flex-col snap-start shrink-0 w-[85vw] sm:w-[45vw] lg:w-[calc(33.333%-1rem)]"
            >
              <div className="h-56 overflow-hidden relative">
                <img
                  src={match.deal.hotel.photos.find(photo => photo.id === match.deal.hotel.coverPhotoId)?.src}
                  alt={match.deal.hotel.photos.find(photo => photo.id === match.deal.hotel.coverPhotoId)?.alt ?? ''}
                  loading="lazy"
                  width="1200"
                  height="800"
                  onError={(event) => {
                    event.currentTarget.src = imageFallbacks.hotel;
                  }}
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                />
              </div>
              <div className="p-5 flex-grow flex flex-col justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-800 mb-1 group-hover:text-blue-900 transition-colors truncate">{match.deal.hotel.name}</h3>
                  <div className="flex items-center text-sm text-slate-500 mb-4">
                    <MapPin className="w-4 h-4 mr-1 text-slate-400" /> {match.deal.hotel.location}
                  </div>
                </div>
                <div className="flex justify-between items-end pt-4 border-t border-slate-100">
                  <div>
                    <span className="text-xs text-slate-400 uppercase tracking-wider block mb-0.5">Example per room / night</span>
                    <span className="text-xl font-black text-blue-900">{formatHotelMoney(match.deal.currency, hotelPricePerRoomNight(match))}</span>
                  </div>
                  <span
                    className="bg-slate-50 text-blue-900 px-4 py-2 rounded-lg font-semibold text-sm group-hover:bg-blue-900 group-hover:text-white transition-colors"
                  >
                    Select
                  </span>
                </div>
              </div>
            </Link>
          ))}
          {!trendingHotels.length && <p role="status">No hotel offers are currently available.</p>}
        </div>
      </section>
      
      <HotelFAQs />
    </div>
  );
};

export default Hotels;