export type BookingCategory = 'Flight' | 'Stay' | 'Tours' | 'Umrah' | 'Visa';

export interface CustomerBooking {
  reference: string;
  ownerEmail: string;
  customerName: string;
  category: BookingCategory;
  title: string;
  summary: string;
  dateLabel: string;
  startDate: string;
  status: 'Confirmed' | 'Action required' | 'Refund in progress' | 'Completed' | 'Processing';
  amount: number;
  amountPaid: number;
  paymentStatus: string;
  travellers: string;
  details: { label: string; value: string }[];
  documents: string[];
  notes?: string;
  balanceDueDate?: string;
}

const ownerEmail = 'amara.okafor@example.com';
const customerName = 'Amara Okafor';

export const customerBookings: CustomerBooking[] = [
  // Confirmed upcoming flight
  {
    reference: 'APX-482916',
    ownerEmail,
    customerName,
    category: 'Flight',
    title: 'Lagos (LOS) to London (LHR)',
    summary: 'Virgin Atlantic · Return · Economy',
    dateLabel: '24 Nov – 02 Dec 2026',
    startDate: '2026-11-24',
    status: 'Confirmed',
    amount: 1250000,
    amountPaid: 1250000,
    paymentStatus: 'Paid in full',
    travellers: 'Amara Okafor · 1 adult',
    details: [
      { label: 'Airline', value: 'Virgin Atlantic · VS 412' },
      { label: 'Route', value: 'Lagos (LOS) to London (LHR)' },
      { label: 'Departure', value: '24 Nov 2026 · 10:30' },
      { label: 'Arrival', value: '24 Nov 2026 · 17:15' },
      { label: 'Return', value: '02 Dec 2026 · 20:10' },
      { label: 'Cabin', value: 'Economy' },
    ],
    documents: ['Invoice', 'E-ticket', 'Booking confirmation'],
    notes: 'Window seat requested.',
  },
  // Pending cancellation scenario - flight
  {
    reference: 'APX-491028',
    ownerEmail,
    customerName,
    category: 'Flight',
    title: 'Port Harcourt (PHC) to Accra (ACC)',
    summary: 'Africa World Airlines · Return · Economy',
    dateLabel: '15 – 22 Dec 2026',
    startDate: '2026-12-15',
    status: 'Action required',
    amount: 650000,
    amountPaid: 650000,
    paymentStatus: 'Paid in full',
    travellers: 'Amara Okafor · 1 adult',
    details: [
      { label: 'Airline', value: 'Africa World Airlines · AW 304' },
      { label: 'Route', value: 'Port Harcourt (PHC) to Accra (ACC)' },
      { label: 'Departure', value: '15 Dec 2026 · 14:00' },
      { label: 'Arrival', value: '15 Dec 2026 · 15:30' },
      { label: 'Return', value: '22 Dec 2026 · 16:45' },
      { label: 'Cabin', value: 'Economy' },
    ],
    documents: ['Invoice', 'E-ticket', 'Booking confirmation'],
    notes: 'Cancellation request initiated. Awaiting supplier confirmation.',
  },
  // Completed hotel stay
  {
    reference: 'APX-736201',
    ownerEmail,
    customerName,
    category: 'Stay',
    title: 'Eko Hotel & Suites, Lagos',
    summary: 'Deluxe Ocean View · 1 room · 2 guests',
    dateLabel: '08 – 12 Nov 2026',
    startDate: '2026-11-08',
    status: 'Completed',
    amount: 840000,
    amountPaid: 840000,
    paymentStatus: 'Paid in full',
    travellers: 'Amara Okafor and guest · 2 guests',
    details: [
      { label: 'Hotel', value: 'Eko Hotel & Suites, Lagos' },
      { label: 'Room', value: 'Deluxe Ocean View · 1 room' },
      { label: 'Check-in', value: '08 Nov 2026 · from 15:00' },
      { label: 'Check-out', value: '12 Nov 2026 · by 11:00' },
      { label: 'Guests', value: '2 adults' },
    ],
    documents: ['Invoice', 'Hotel confirmation', 'Receipt'],
    notes: 'Stay completed successfully. Thank you for choosing Eko Hotel!',
  },
  // Pending refund - hotel
  {
    reference: 'APX-623541',
    ownerEmail,
    customerName,
    category: 'Stay',
    title: 'Radisson Blu Ikeja, Lagos',
    summary: 'Business Suite · 1 room · 1 guest',
    dateLabel: '30 Oct – 03 Nov 2026',
    startDate: '2026-10-30',
    status: 'Refund in progress',
    amount: 625000,
    amountPaid: 625000,
    paymentStatus: 'Refund pending · ₦625,000',
    travellers: 'Amara Okafor · 1 guest',
    details: [
      { label: 'Hotel', value: 'Radisson Blu Ikeja, Lagos' },
      { label: 'Room', value: 'Business Suite · 1 room' },
      { label: 'Check-in', value: '30 Oct 2026 · from 14:00' },
      { label: 'Check-out', value: '03 Nov 2026 · by 11:00' },
      { label: 'Guests', value: '1 adult' },
    ],
    documents: ['Invoice', 'Hotel confirmation', 'Refund request receipt'],
    notes: 'Full refund in progress. Expected within 5-7 business days.',
  },
  // Confirmed tour with balance due
  {
    reference: 'APX-550284',
    ownerEmail,
    customerName,
    category: 'Tours',
    title: 'Zanzibar Escape',
    summary: 'Zanzibar, Tanzania · 5 nights',
    dateLabel: '18 – 23 Jan 2027',
    startDate: '2027-01-18',
    status: 'Action required',
    amount: 1400000,
    amountPaid: 700000,
    paymentStatus: 'Balance due · ₦700,000',
    travellers: 'Amara Okafor and guest · 2 travellers',
    details: [
      { label: 'Tour', value: 'Zanzibar Escape · 5 nights' },
      { label: 'Destination', value: 'Zanzibar, Tanzania' },
      { label: 'Dates', value: '18 – 23 Jan 2027' },
      { label: 'Travellers', value: '2 adults' },
      { label: 'Itinerary', value: 'Stone Town, Nungwi Beach, Spice Farm Tour' },
    ],
    documents: ['Invoice', 'Tour itinerary', 'Travel guide'],
    notes: 'Balance payment due 2 weeks before travel.',
    balanceDueDate: '2027-01-04',
  },
  // Confirmed Umrah
  {
    reference: 'APX-664120',
    ownerEmail,
    customerName,
    category: 'Umrah',
    title: 'Ramadan Umrah Tour',
    summary: 'Makkah & Madinah · 10 nights',
    dateLabel: '12 – 22 Feb 2027',
    startDate: '2027-02-12',
    status: 'Confirmed',
    amount: 3250000,
    amountPaid: 3250000,
    paymentStatus: 'Paid in full',
    travellers: 'Amara Okafor · 1 traveller',
    details: [
      { label: 'Tour', value: 'Ramadan Umrah Tour · 10 nights' },
      { label: 'Destination', value: 'Makkah and Madinah, Saudi Arabia' },
      { label: 'Dates', value: '12 – 22 Feb 2027' },
      { label: 'Travellers', value: '1 adult' },
      { label: 'Visa', value: 'Included' },
    ],
    documents: ['Invoice', 'Umrah confirmation', 'Travel itinerary', 'Visa documentation'],
    notes: 'All travel arrangements confirmed. Pre-travel briefing scheduled.',
  },
  // Upcoming flight with partial payment
  {
    reference: 'APX-905731',
    ownerEmail,
    customerName,
    category: 'Flight',
    title: 'Lagos (LOS) to Dubai (DXB)',
    summary: 'Emirates · Return · Business Class',
    dateLabel: '20 – 27 Jan 2027',
    startDate: '2027-01-20',
    status: 'Action required',
    amount: 2400000,
    amountPaid: 1200000,
    paymentStatus: '50% deposit paid · balance due',
    travellers: 'Amara Okafor · 1 adult',
    details: [
      { label: 'Airline', value: 'Emirates · EK 784' },
      { label: 'Route', value: 'Lagos (LOS) to Dubai (DXB)' },
      { label: 'Departure', value: '20 Jan 2027 · 23:55' },
      { label: 'Arrival', value: '21 Jan 2027 · 06:30' },
      { label: 'Return', value: '27 Jan 2027 · 09:30' },
      { label: 'Cabin', value: 'Business Class' },
    ],
    documents: ['Invoice', 'Booking confirmation'],
    notes: 'Tickets issued upon balance payment.',
    balanceDueDate: '2026-12-25',
  },
  // Processing visa application
  {
    reference: 'APX-118903',
    ownerEmail,
    customerName,
    category: 'Visa',
    title: 'United States Visitor Visa',
    summary: 'United States · B-2 Tourist',
    dateLabel: 'Application submitted 02 Nov 2026',
    startDate: '2026-11-02',
    status: 'Processing',
    amount: 455000,
    amountPaid: 455000,
    paymentStatus: 'Paid in full',
    travellers: 'Amara Okafor · 1 applicant',
    details: [
      { label: 'Visa type', value: 'B-2 Tourist Visa' },
      { label: 'Destination', value: 'United States' },
      { label: 'Application status', value: 'Under Review' },
      { label: 'Submitted', value: '02 Nov 2026' },
      { label: 'Interview', value: 'Scheduled 15 Dec 2026' },
    ],
    documents: ['Invoice', 'Application receipt', 'Document checklist', 'Interview confirmation'],
  },
];

export const formatBookingAmount = (amount: number) => `₦${amount.toLocaleString('en-NG')}`;