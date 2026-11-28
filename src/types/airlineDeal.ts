export type DealStatus = 'Draft' | 'Active' | 'Paused' | 'Expired';
export type DealTripType = 'One-way' | 'Return';
export type DealExceptionType = 'single-date' | 'date-range' | 'weekday-range';

export type DealFare = { baseFare?: number; taxes?: number };
export type DealBaggageAllowance = { included: boolean; pieces?: number; weightKg?: number };
export type DealFareConditionType = 'yes' | 'no' | 'with-fee';
export type DealFareConditions = {
  refundable?: DealFareConditionType;
  refundFee?: number;
  changesAllowed?: DealFareConditionType;
  changeFee?: number;
  notes?: string;
};
export type DealRoute = { origin: string; destination: string };

export type DealSegment = {
  id: string;
  airline: string;
  flightNumber: string;
  operatingAirline: string;
  origin: string;
  destination: string;
  departureTime: string;
  departureDayOffset: number;
  arrivalTime: string;
  arrivalDayOffset: number;
  departureTerminal: string;
  arrivalTerminal: string;
  aircraft?: string;
  cabin: string;
  cabinBaggage?: DealBaggageAllowance;
  checkedBaggage?: DealBaggageAllowance;
  baggage: string;
};

export type DealJourney = { segments: DealSegment[] };

export type DealScheduleException = {
  id: string;
  type: DealExceptionType;
  date: string;
  startDate: string;
  endDate: string;
  daysOfWeek: number[];
  seatsAvailable?: number;
  adultPriceOverride?: number;
  returnDayOffset?: number;
  closed: boolean;
  note: string;
};

export type DealSchedule = {
  dateRangeStart: string;
  dateRangeEnd: string;
  daysOfWeek: number[];
  returnDayOffset: number;
  defaultAdultPrice: number;
  exceptions: DealScheduleException[];
};

export type AirlineDeal = {
  id: string;
  isSeed?: boolean;
  title: string;
  description: string;
  airline: string;
  cabin: string;
  tripType: DealTripType;
  routes: DealRoute[];
  flightNumber: string;
  departureTime: string;
  arrivalTime: string;
  stops: number;
  baggage: string;
  travelStartDate: string;
  travelEndDate: string;
  fares: { adult: DealFare; child: DealFare; infant: DealFare };
  fareConditions?: DealFareConditions;
  currency: string;
  seatsAvailable: number;
  salesStartDate: string;
  salesEndDate: string;
  bookingCutOffHours: number;
  image: string;
  imageAlt?: string;
  featured: boolean;
  displayOrder: number;
  internalNotes: string;
  status: DealStatus;
  outboundJourney?: DealJourney;
  returnJourney?: DealJourney;
  minimumConnectionMinutes?: number;
  schedule?: DealSchedule;
  createdAt: string;
  updatedAt: string;
};

export type NormalizedFlightResult = {
  id: number;
  airline: string;
  flightNumber: string;
  departureTime: string;
  arrivalTime: string;
  departureAirport: string;
  arrivalAirport: string;
  duration: string;
  stops: number;
  price: string;
  baggage?: string;
  isCheapest?: boolean;
  layovers?: { airport: string; country?: string; duration: string }[];
};

export type AdaptedDealResult = {
  result: NormalizedFlightResult;
  dealId: string;
  dealTitle: string;
  departureDate: string;
  returnDate?: string;
  adultPrice: number;
  adultBaseFare: number;
  adultTaxes: number;
  outboundSegments: NonNullable<AirlineDeal['outboundJourney']>['segments'];
  returnSegments?: NonNullable<AirlineDeal['returnJourney']>['segments'];
  refundConditions?: string;
  fareConditions?: string;
};