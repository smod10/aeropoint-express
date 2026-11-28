// Demo deal types mirror the admin contract; no admin storage is read here.
export type HotelDealStatus = 'Draft' | 'Active' | 'Paused' | 'Expired';
export type HotelDealType = 'percentage-off' | 'fixed-nightly-rate' | 'free-nights' | 'bundle';
export type MealPlan = 'room-only' | 'breakfast' | 'half-board' | 'full-board';
export type Occupancy = 'single' | 'double' | 'extra-adult' | 'child';
export type DealExceptionType = 'single-date' | 'date-range' | 'weekday-range';
export interface HotelDealRate { roomTypeId: string; occupancy: Occupancy; mealPlan: MealPlan; price: number }
export interface HotelDealException {
  id: string; type: DealExceptionType; date: string; startDate: string; endDate: string; daysOfWeek: number[];
  roomTypeIds: string[] | null; roomsAvailablePerNight?: number; rates: HotelDealRate[]; closed: boolean; note: string;
}
export interface HotelDeal {
  id: string;
  isSeed?: boolean;
  hotel: {
    name: string; location: string; starRating?: number; description: string; amenities: string[];
    photos: { id: string; src: string; alt: string }[]; coverPhotoId: string;
    checkInTime: string; checkOutTime: string; houseRules: string;
  };
  roomTypes: { id: string; name: string; maxGuests?: number; description: string; bedType: string; defaultRoomsAvailablePerNight?: number }[];
  title: string; description: string; dealType: HotelDealType; discount?: number; stayNights?: number; payNights?: number;
  repeatFreeNights: boolean; currency: string;
  schedule: { dateRangeStart: string; dateRangeEnd: string; defaultRates: HotelDealRate[]; exceptions: HotelDealException[] };
  stayRules: { validCheckInStartDate: string; validCheckInEndDate: string; allowedCheckInWeekdays: number[]; minimumNights?: number; maximumNights?: number; bookAtLeastDaysInAdvance?: number };
  inclusions: string[]; cancellationPolicy: { type: 'free-until' | 'non-refundable'; daysBefore?: number };
  taxesAndFeesIncluded: boolean; salesStartDate: string; salesEndDate: string; featured: boolean; displayOrder: number;
  internalNotes: string; status: HotelDealStatus; createdAt: string; updatedAt: string;
}
export type HotelDealDraft = Omit<HotelDeal, 'id' | 'createdAt' | 'updatedAt'>;
