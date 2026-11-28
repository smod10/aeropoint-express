import type { HotelDeal, MealPlan } from '../services/hotelDealsService';
import { quoteHotelStay } from './hotelStayPricing';

export type HotelSearch = { destination: string; checkInDate: string; checkOutDate: string; rooms: number; adults: number; children: number };
type RoomQuote = { adults: number; children: number; nightly: { date: string; amount: number; free: boolean }[]; total: number };
export type HotelDealMatch = { deal: HotelDeal; roomTypeId: string; mealPlan: MealPlan; rooms: RoomQuote[]; total: number; nights: number; search: HotelSearch };

function validDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

export function matchHotelDeal(deal: HotelDeal, search: HotelSearch, today: string): HotelDealMatch[] {
  const { destination, checkInDate, checkOutDate, rooms, adults, children } = search;
  if (!validDate(today) || !validDate(checkInDate) || !validDate(checkOutDate) ||
      ![rooms, adults, children].every(Number.isInteger) || rooms < 1 || rooms > 8 || adults < rooms || adults > 32 || children < 0 || children > 32) return [];
  const nights = (Date.parse(`${checkOutDate}T00:00:00Z`) - Date.parse(`${checkInDate}T00:00:00Z`)) / 86400000;
  const advance = (Date.parse(`${checkInDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000;
  if (nights < 1 || nights > 365 || advance < (deal.stayRules.bookAtLeastDaysInAdvance ?? 0) || deal.status !== 'Active' || today < deal.salesStartDate || today > deal.salesEndDate ||
      (destination.trim() && !`${deal.hotel.name} ${deal.hotel.location}`.toLowerCase().includes(destination.trim().toLowerCase()))) return [];
  const matches: HotelDealMatch[] = [];
  for (const room of deal.roomTypes) for (const mealPlan of ['room-only', 'breakfast', 'half-board', 'full-board'] as MealPlan[]) {
    const cache = new Map<string, RoomQuote[] | null>();
    function allocate(left: number, remainingAdults: number, remainingChildren: number): RoomQuote[] | null {
      if (!left) return remainingAdults === 0 && remainingChildren === 0 ? [] : null;
      if (remainingAdults < left || remainingAdults + remainingChildren > left * (room.maxGuests ?? 0)) return null;
      const key = `${left}:${remainingAdults}:${remainingChildren}`;
      if (cache.has(key)) return cache.get(key) ?? null;
      let best: RoomQuote[] | null = null;
      for (let a = 1; a <= Math.min(remainingAdults - left + 1, room.maxGuests ?? 0); a++) {
        for (let c = 0; c <= Math.min(remainingChildren, (room.maxGuests ?? 0) - a); c++) {
          const quote = quoteHotelStay(deal, room.id, checkInDate, nights, a, c, mealPlan, rooms);
          if ('error' in quote || quote.nightly === undefined || quote.total === undefined) continue;
          const rest = allocate(left - 1, remainingAdults - a, remainingChildren - c);
          if (!rest) continue;
          const candidate = [{ adults: a, children: c, nightly: quote.nightly, total: quote.total }, ...rest];
          if (!best || candidate.reduce((sum, item) => sum + item.total, 0) < best.reduce((sum, item) => sum + item.total, 0)) best = candidate;
        }
      }
      cache.set(key, best);
      return best;
    }
    const allocated = allocate(rooms, adults, children);
    if (allocated) matches.push({ deal, roomTypeId: room.id, mealPlan, rooms: allocated, total: allocated.reduce((sum, item) => sum + item.total, 0), nights, search });
  }
  return matches.sort((a, b) => a.total - b.total);
}

export function formatHotelMoney(currency: string, value: number): string {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 2 }).format(value);
}
