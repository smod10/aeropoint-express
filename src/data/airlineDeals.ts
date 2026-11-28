import type { AirlineDeal } from '../types/airlineDeal';

const salesStartDate = '2026-10-01';
const salesEndDate = '2026-12-20';
const travelStartDate = '2026-11-01';
const travelEndDate = '2027-02-28';
const serviceDays = [0, 1, 2, 3, 4, 5, 6];
const timestamps = { createdAt: '2026-10-20T09:00:00.000Z', updatedAt: '2026-10-26T09:00:00.000Z' };

export const sampleAirlineDeals: AirlineDeal[] = [
  {
    id: 'deal-demo-1', title: 'Lagos to London Direct', description: 'Fly nonstop from Lagos to London with British Airways.',
    airline: 'British Airways', cabin: 'Economy', tripType: 'One-way',
    routes: [{ origin: 'LOS', destination: 'LHR' }], flightNumber: 'BA 074', departureTime: '23:10', arrivalTime: '05:25', stops: 0, baggage: '23 kg checked baggage',
    travelStartDate, travelEndDate, fares: { adult: { baseFare: 720000, taxes: 185000 }, child: { baseFare: 570000, taxes: 145000 }, infant: { baseFare: 120000, taxes: 45000 } },
    currency: 'NGN', seatsAvailable: 18, salesStartDate, salesEndDate, bookingCutOffHours: 24,
    image: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=640&q=80', featured: true, displayOrder: 1, internalNotes: '', status: 'Active',
    outboundJourney: { segments: [{ id: 'direct-out-1', airline: 'British Airways', flightNumber: 'BA 074', operatingAirline: '', origin: 'LOS', destination: 'LHR', departureTime: '23:10', departureDayOffset: 0, arrivalTime: '05:25', arrivalDayOffset: 1, departureTerminal: 'I', arrivalTerminal: '5', cabin: 'Economy', baggage: '23 kg checked baggage' }] },
    minimumConnectionMinutes: 60, schedule: { dateRangeStart: travelStartDate, dateRangeEnd: travelEndDate, daysOfWeek: serviceDays, returnDayOffset: 7, defaultAdultPrice: 905000, exceptions: [] }, ...timestamps,
  },
  {
    id: 'deal-demo-2', title: 'Lagos to London via Paris', description: 'A one-stop connection through Paris with Air France.',
    airline: 'Air France', cabin: 'Economy', tripType: 'One-way',
    routes: [{ origin: 'LOS', destination: 'CDG' }, { origin: 'CDG', destination: 'LHR' }], flightNumber: 'AF 149', departureTime: '22:45', arrivalTime: '09:00', stops: 1, baggage: '23 kg checked baggage',
    travelStartDate, travelEndDate, fares: { adult: { baseFare: 640000, taxes: 170000 }, child: { baseFare: 510000, taxes: 138000 }, infant: { baseFare: 105000, taxes: 40000 } },
    currency: 'NGN', seatsAvailable: 12, salesStartDate, salesEndDate, bookingCutOffHours: 18,
    image: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=640&q=80', featured: true, displayOrder: 2, internalNotes: '', status: 'Active',
    outboundJourney: { segments: [
      { id: 'connect-out-1', airline: 'Air France', flightNumber: 'AF 149', operatingAirline: '', origin: 'LOS', destination: 'CDG', departureTime: '22:45', departureDayOffset: 0, arrivalTime: '06:20', arrivalDayOffset: 1, departureTerminal: '', arrivalTerminal: '2E', cabin: 'Economy', baggage: '23 kg checked baggage' },
      { id: 'connect-out-2', airline: 'Air France', flightNumber: 'AF 1680', operatingAirline: '', origin: 'CDG', destination: 'LHR', departureTime: '08:50', departureDayOffset: 1, arrivalTime: '09:00', arrivalDayOffset: 1, departureTerminal: '2F', arrivalTerminal: '4', cabin: 'Economy', baggage: '23 kg checked baggage' },
    ] },
    minimumConnectionMinutes: 60, schedule: { dateRangeStart: travelStartDate, dateRangeEnd: travelEndDate, daysOfWeek: serviceDays, returnDayOffset: 7, defaultAdultPrice: 810000, exceptions: [] }, ...timestamps,
  },
  {
    id: 'deal-demo-3', title: 'London Return Escape', description: 'Return direct flights between Lagos and London.',
    airline: 'Virgin Atlantic', cabin: 'Economy', tripType: 'Return',
    routes: [{ origin: 'LOS', destination: 'LHR' }], flightNumber: 'VS 412', departureTime: '10:30', arrivalTime: '16:00', stops: 0, baggage: '2 x 23 kg checked baggage',
    travelStartDate, travelEndDate, fares: { adult: { baseFare: 990000, taxes: 255000 }, child: { baseFare: 780000, taxes: 205000 }, infant: { baseFare: 165000, taxes: 60000 } },
    currency: 'NGN', seatsAvailable: 8, salesStartDate, salesEndDate, bookingCutOffHours: 24,
    image: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=640&q=80', featured: true, displayOrder: 3, internalNotes: '', status: 'Active',
    outboundJourney: { segments: [{ id: 'return-out-1', airline: 'Virgin Atlantic', flightNumber: 'VS 412', operatingAirline: '', origin: 'LOS', destination: 'LHR', departureTime: '10:30', departureDayOffset: 0, arrivalTime: '16:00', arrivalDayOffset: 0, departureTerminal: 'I', arrivalTerminal: '3', cabin: 'Economy', baggage: '2 x 23 kg checked baggage' }] },
    returnJourney: { segments: [{ id: 'return-in-1', airline: 'Virgin Atlantic', flightNumber: 'VS 411', operatingAirline: '', origin: 'LHR', destination: 'LOS', departureTime: '20:10', departureDayOffset: 0, arrivalTime: '05:30', arrivalDayOffset: 1, departureTerminal: '3', arrivalTerminal: 'I', cabin: 'Economy', baggage: '2 x 23 kg checked baggage' }] },
    minimumConnectionMinutes: 60, schedule: { dateRangeStart: travelStartDate, dateRangeEnd: travelEndDate, daysOfWeek: serviceDays, returnDayOffset: 7, defaultAdultPrice: 1245000, exceptions: [] }, ...timestamps,
  },
];