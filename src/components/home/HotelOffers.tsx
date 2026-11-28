import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { dayOffset, sampleHotelDeals } from '../../data/hotelDeals';
import { formatHotelMoney, matchHotelDeal, type HotelDealMatch } from '../../utils/hotelDealSearch';

export default function HotelOffers() {
  const navigate = useNavigate();
  const [offers, setOffers] = useState<HotelDealMatch[] | null>(null);
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      const today = dayOffset(0);
      const results = sampleHotelDeals.filter(deal => deal.featured).sort((a, b) => a.displayOrder - b.displayOrder).flatMap(deal => {
        const nights = Math.max(deal.stayRules.minimumNights ?? 1, deal.stayNights ?? 1);
        for (let offset = 0; offset <= 365; offset++) {
          for (const adults of [2, 1]) {
            const search = { destination: deal.hotel.location, checkInDate: dayOffset(offset), checkOutDate: dayOffset(offset + nights), rooms: 1, adults, children: 0 };
            const match = matchHotelDeal(deal, search, today)[0];
            if (match) return [match];
          }
        }
        return [];
      });
      if (active) setOffers(results);
    });
    return () => { active = false; };
  }, []);
  if (!offers) return <p role="status" className="mx-auto max-w-7xl px-4 py-4 text-sm text-slate-500">Loading hotel offers…</p>;
  if (!offers.length) return <span className="sr-only" role="status">No hotel offers available.</span>;
  return <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8" aria-label="Hotel offers">
    <h2 className="mb-5 text-2xl font-extrabold text-blue-950">Hotel offers</h2>
    <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3">
      {offers.map(match => <article key={match.deal.id} className="w-72 shrink-0 snap-start overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm sm:w-80">
        <img className="h-40 w-full object-cover" src={match.deal.hotel.photos.find(photo => photo.id === match.deal.hotel.coverPhotoId)?.src} alt={match.deal.hotel.name} />
        <div className="space-y-2 p-4"><h3 className="font-bold text-blue-950">{match.deal.hotel.name}</h3><p className="text-sm text-slate-600">{match.deal.title}</p>
          <p className="text-sm font-bold">From {formatHotelMoney(match.deal.currency, Math.min(...match.rooms.flatMap(room => room.nightly.map(night => night.amount))))} / night</p>
          <button className="rounded-lg bg-amber-500 px-4 py-2 font-bold text-blue-950" onClick={() => navigate('/hotels/search', { state: match.search })}>Book now</button>
        </div>
      </article>)}
    </div>
  </section>;
}
