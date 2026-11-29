import { packageSharingPlaces, packageSharingTypes, type PackageDeal } from './packageDealPricing';
import { availablePackageDepartures, packageSelectionLimits, quotePackageSelection, type PackageSelection } from './packageDealSelection';

export type PackageSearch = { destination: string; departure: string; travellers: number };

export function readPackageSearch(params: URLSearchParams): PackageSearch | undefined {
  const travellers = params.has('travellers') ? Number(params.get('travellers')) : 2;
  const departure = params.get('departure') ?? '';
  if (['destination', 'departure', 'travellers'].some(key => params.getAll(key).length > 1) ||
      !Number.isSafeInteger(travellers) || travellers < 1 || travellers > packageSelectionLimits.adults ||
      (departure && (!/^\d{4}-\d{2}-\d{2}$/.test(departure) || !Number.isFinite(Date.parse(`${departure}T00:00:00Z`)) || new Date(`${departure}T00:00:00Z`).toISOString().slice(0, 10) !== departure))) return;
  return { destination: (params.get('destination') ?? '').trim(), departure, travellers };
}

export function searchPackageDeals(deals: PackageDeal[], search: PackageSearch, today: string) {
  return deals.flatMap(deal => {
    const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (search.destination && !normalize(deal.destination).includes(normalize(search.destination))) return [];
    const dates = availablePackageDepartures(deal, today).filter(date => !search.departure || date === search.departure);
    const best: { value?: { selection: PackageSelection; price: number; earlyBird: boolean } } = {};
    const rooms: PackageSelection['rooms'] = [];
    const findRooms = (typeIndex: number, left: number, departure: string) => {
      if (typeIndex === packageSharingTypes.length) {
        if (left !== 0 || !rooms.length) return;
        const selection: PackageSelection = { departure, adults: search.travellers, children: [], rooms: rooms.map(room => ({ ...room })) };
        const quote = quotePackageSelection(deal, selection, today);
        if ('error' in quote) return;
        for (const room of quote.rooms) {
          if (!best.value || room.adultPrice < best.value.price) best.value = { selection, price: room.adultPrice, earlyBird: room.earlyBird };
        }
        return;
      }
      const type = packageSharingTypes[typeIndex];
      const places = packageSharingPlaces[type];
      const max = deal.pricing.sharing[type].enabled && deal.pricing.sharing[type].standard !== undefined ? Math.floor(left / places) : 0;
      for (let count = 0; count <= max; count++) {
        for (let n = 0; n < count; n++) rooms.push({ sharing: type, adults: places });
        findRooms(typeIndex + 1, left - count * places, departure);
        rooms.splice(rooms.length - count, count);
      }
    };
    for (const date of dates) findRooms(0, search.travellers, date);
    return best.value ? [{ deal, ...best.value }] : [];
  });
}
