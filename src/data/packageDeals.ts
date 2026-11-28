import type { PackageDeal } from '../utils/packageDealPricing';

function dayOffset(days: number): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const createdAt = new Date().toISOString();
export const samplePackageDeals: PackageDeal[] = [{
  id: 'package-zanzibar',
  title: 'Zanzibar Island Escape',
  description: 'Explore Stone Town and the island coast with a guided group.',
  destination: 'Zanzibar, Tanzania',
  departureCity: 'Lagos',
  meetingPoint: 'Lagos airport',
  durationDays: 5, durationNights: 4,
  photos: [{ id: 'cover', src: 'https://images.unsplash.com/photo-1586861635167-e5223aadc9fe?w=1200&q=80', alt: 'Zanzibar coastline' }],
  coverPhotoId: 'cover',
  itinerary: [
    { id: 'day-1', day: 1, title: 'Arrival', description: 'Arrive and transfer to the hotel.' },
    { id: 'day-2', day: 2, title: 'Stone Town', description: 'Discover the city on a guided tour.' },
    { id: 'day-3', day: 3, title: 'Island coast', description: 'Enjoy time by the sea.' },
    { id: 'day-4', day: 4, title: 'Free day', description: 'Explore at your own pace.' },
    { id: 'day-5', day: 5, title: 'Departure', description: 'Transfer for the return journey.' },
  ],
  inclusions: ['Accommodation', 'Breakfast', 'Transfers', 'Guided tours'],
  exclusions: ['Visa fees', 'Travel insurance'],
  cancellationScale: [{ id: 'tier-1', daysBefore: 60, chargePercent: 10 }, { id: 'tier-2', daysBefore: 0, chargePercent: 100 }],
  visaNotes: 'Check the entry requirements for your passport before travel.',
  passportNotes: 'Your passport must be valid for travel.',
  salesStartDate: dayOffset(-30), salesEndDate: dayOffset(180), featured: true, displayOrder: 1,
  status: 'Active', currency: 'NGN',
  schedule: {
    dateRangeStart: dayOffset(60), dateRangeEnd: dayOffset(180), daysOfWeek: [3, 6], defaultSeats: 20,
    exceptions: [
      { id: 'season', type: 'weekday-range', date: '', startDate: dayOffset(70), endDate: dayOffset(180), daysOfWeek: [6], seats: 12, standardPrices: { twin: 950000 }, earlyBirdPrices: { twin: 850000 }, earlyBirdBookBy: dayOffset(45), closed: false, note: '' },
    ],
  },
  pricing: {
    sharing: {
      single: { enabled: true, standard: 1200000, earlyBird: 1100000 },
      twin: { enabled: true, standard: 900000, earlyBird: 800000 },
      triple: { enabled: true, standard: 800000, earlyBird: 700000 },
      quad: { enabled: true, standard: 750000 },
    },
    childBands: [
      { id: 'infant', minAge: 0, maxAge: 1, price: 100000, occupiesPlace: false },
      { id: 'child', minAge: 2, maxAge: 11, price: 500000, occupiesPlace: true },
      { id: 'teen', minAge: 12, price: 650000, occupiesPlace: true },
    ],
    maxChildrenPerAdult: 2, earlyBirdBookBy: dayOffset(30),
    deposit: { type: 'percentage', amount: 20 }, balanceDueDaysBefore: 45,
  },
  minimumTravellers: 8, minimumDecisionDaysBefore: 30, maximumGroupSize: 20, bookingCutoffDays: 7,
  createdAt, updatedAt: createdAt,
}];
