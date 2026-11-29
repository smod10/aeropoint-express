import type { AirlineDeal } from '../types/airlineDeal';
import type { HotelDeal } from '../services/hotelDealsService';
import type { PackageDeal } from './packageDealPricing';
import { packageSharingPlaces, packageSharingTypes } from './packageDealPricing';
import { availablePackageDepartures, packageSelectionParams, quotePackageSelection, type PackageSelection } from './packageDealSelection';
import { lagosToday, offsetDate } from '../seeds/dealSeeds';
import { flightDealOffer } from './flightDealOffers';
import { formatHotelMoney, hotelMatchUrl, hotelPricePerRoomNight, suggestedHotelStay } from './hotelDealSearch';

export type OfferCategory = 'flights' | 'hotels' | 'packages';
export type HomepageOffer = { id: string; title: string; location: string; image: string; price: string; detail: string; href: string; order: number };
type DealLists = { airlines: AirlineDeal[]; hotels: HotelDeal[]; packages: PackageDeal[] };

const ordered = (deal: { featured: boolean; displayOrder: number }) => deal.featured || Number.isFinite(deal.displayOrder);
const order = (value: number) => Number.isFinite(value) ? value : Number.POSITIVE_INFINITY;
const sorted = (cards: HomepageOffer[]) => cards.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
const usableCurrency = (currency: string) => /^[A-Z]{3}$/.test(currency);

export function homepageDealOffers(deals: DealLists, now = new Date()): Record<OfferCategory, HomepageOffer[]> {
  const today = lagosToday(now);
  const flights = deals.airlines.filter(ordered).flatMap(deal => {
    if (!usableCurrency(deal.currency)) return [];
    const offer = flightDealOffer(deal, now);
    return offer ? [{
      id: deal.id, title: deal.title, location: `${offer.origin} to ${offer.destination}`, image: deal.image,
      price: formatHotelMoney(deal.currency, offer.price), detail: `${deal.airline} · ${deal.tripType}`,
      href: offer.href, order: order(deal.displayOrder),
    }] : [];
  });
  const hotels = deals.hotels.filter(ordered).flatMap(deal => {
    if (!deal.id || !usableCurrency(deal.currency)) return [];
    const match = suggestedHotelStay(deal, today, days => offsetDate(today, days));
    return match ? [{
      id: deal.id, title: deal.title, location: deal.hotel.location,
      image: deal.hotel.photos.find(photo => photo.id === deal.hotel.coverPhotoId)?.src ?? '',
      price: formatHotelMoney(deal.currency, hotelPricePerRoomNight(match)), detail: `${deal.hotel.name} · per room / night`,
      href: hotelMatchUrl(match), order: order(deal.displayOrder),
    }] : [];
  });
  const packages = deals.packages.filter(ordered).flatMap(deal => {
    if (!deal.id || !usableCurrency(deal.currency)) return [];
    let best: { selection: PackageSelection; price: number; earlyBird: boolean } | undefined;
    for (const departure of availablePackageDepartures(deal, today)) {
      for (const sharing of packageSharingTypes) {
        const adults = packageSharingPlaces[sharing];
        const selection: PackageSelection = { departure, adults, children: [], rooms: [{ sharing, adults }] };
        const quote = quotePackageSelection(deal, selection, today);
        if ('error' in quote) continue;
        const room = quote.rooms[0];
        if (!best || room.adultPrice < best.price) best = { selection, price: room.adultPrice, earlyBird: room.earlyBird };
      }
    }
    if (!best) return [];
    return [{
      id: deal.id, title: deal.title, location: deal.destination,
      image: deal.photos.find(photo => photo.id === deal.coverPhotoId)?.src ?? '',
      price: formatHotelMoney(deal.currency, best.price),
      detail: `${deal.durationDays ?? ''} days · per person${best.earlyBird ? ' · early-bird' : ''}`,
      href: `/packages/deals/${encodeURIComponent(deal.id)}?${packageSelectionParams(deal, best.selection)}`,
      order: order(deal.displayOrder),
    }];
  });
  return { flights: sorted(flights), hotels: sorted(hotels), packages: sorted(packages) };
}
