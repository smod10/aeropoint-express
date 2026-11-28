import type { HotelDeal } from '../services/hotelDealsService';

function dayOffset(days: number): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const start = dayOffset(0);
const end = dayOffset(365);
const createdAt = new Date().toISOString();
export const sampleHotelDeals: HotelDeal[] = [{
  id: 'hotel-london',
  hotel: {
    name: 'Mayfair City Hotel', location: 'London, United Kingdom', starRating: 4, description: 'A central London stay.',
    amenities: ['Wi-Fi', 'Breakfast', 'Gym'],
    photos: [{ id: 'cover', src: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=1200&q=80', alt: 'Hotel pool' }, { id: 'room', src: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=1200&q=80', alt: 'Guest room' }],
    coverPhotoId: 'cover', checkInTime: '15:00', checkOutTime: '11:00', houseRules: 'No smoking in rooms.',
  },
  roomTypes: [
    { id: 'standard', name: 'Standard room', maxGuests: 3, description: 'A comfortable city room.', bedType: 'Double bed', defaultRoomsAvailablePerNight: 4 },
    { id: 'family', name: 'Family room', maxGuests: 4, description: 'Room for the family.', bedType: '', defaultRoomsAvailablePerNight: 2 },
  ],
  title: 'Stay 3 nights, pay 2', description: 'Enjoy a complimentary night in London.',
  dealType: 'free-nights', stayNights: 3, payNights: 2, repeatFreeNights: false, currency: 'NGN',
  schedule: {
    dateRangeStart: start, dateRangeEnd: end,
    defaultRates: [
      { roomTypeId: 'standard', occupancy: 'single', mealPlan: 'room-only', price: 75000 },
      { roomTypeId: 'standard', occupancy: 'double', mealPlan: 'room-only', price: 95000 },
      { roomTypeId: 'standard', occupancy: 'child', mealPlan: 'room-only', price: 15000 },
      { roomTypeId: 'family', occupancy: 'single', mealPlan: 'room-only', price: 110000 },
      { roomTypeId: 'family', occupancy: 'double', mealPlan: 'room-only', price: 130000 },
      { roomTypeId: 'family', occupancy: 'extra-adult', mealPlan: 'room-only', price: 25000 },
      { roomTypeId: 'family', occupancy: 'child', mealPlan: 'room-only', price: 15000 },
    ],
    exceptions: [{ id: 'blackout', type: 'single-date', date: dayOffset(30), startDate: '', endDate: '', daysOfWeek: [], roomTypeIds: null, rates: [], closed: true, note: '' }],
  },
  stayRules: { validCheckInStartDate: start, validCheckInEndDate: end, allowedCheckInWeekdays: [0, 1, 2, 3, 4, 5, 6], minimumNights: 1, maximumNights: 14, bookAtLeastDaysInAdvance: 2 },
  inclusions: ['Wi-Fi'], cancellationPolicy: { type: 'free-until', daysBefore: 3 }, taxesAndFeesIncluded: true,
  salesStartDate: start, salesEndDate: end, featured: true, displayOrder: 1, internalNotes: '', status: 'Active', createdAt, updatedAt: createdAt,
}];

export { dayOffset };
