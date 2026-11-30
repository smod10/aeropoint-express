import React, { useEffect, useRef, useState } from 'react';
import { X, Plane, ChevronDown, ChevronRight, CheckCircle2, BaggageClaim, Info } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { DealSegment } from '../types/airlineDeal';

interface FlightDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
  flight?: {
    airline?: string;
    flightNumber?: string;
    departureTime?: string;
    arrivalTime?: string;
    departureAirport?: string;
    arrivalAirport?: string;
    duration?: string;
    stops?: number;
    layovers?: { airport: string; country?: string; duration: string }[];
    tripType?: 'One-way' | 'Return';
    isDomestic?: boolean;
    from?: string;
    to?: string;
    departDate?: string;
    returnDate?: string;
    travelClass?: string;
    passengers?: { adults: number; children: number; infants: number };
    dealId?: string;
    dealTitle?: string;
    dealDepartureDate?: string;
    dealReturnDate?: string;
    dealAdultPrice?: number;
    dealAdultBaseFare?: number;
    dealAdultTaxes?: number;
    dealCabin?: string;
    baggage?: string;
    refundConditions?: string;
    fareConditions?: string;
    dealOutboundSegments?: DealSegment[];
    dealReturnSegments?: DealSegment[];
  };
}

function segmentBaggageText(segment: DealSegment): string[] {
  const describe = (label: string, allowance?: DealSegment['cabinBaggage']) => {
    if (!allowance) return undefined;
    if (!allowance.included) return `No ${label.toLowerCase()} included`;
    const details = [
      allowance.pieces !== undefined ? `${allowance.pieces} ${allowance.pieces === 1 ? 'piece' : 'pieces'}` : '',
      allowance.weightKg !== undefined ? `${allowance.weightKg} kg` : '',
    ].filter(Boolean).join(' · ');
    return details ? `${label}: ${details}` : undefined;
  };
  const structured = [describe('Cabin bag', segment.cabinBaggage), describe('Checked bag', segment.checkedBaggage)].filter((value): value is string => Boolean(value));
  return structured.length ? structured : segment.baggage.trim() ? [segment.baggage.trim()] : [];
}

const FlightDetailsModal: React.FC<FlightDetailsModalProps> = ({ isOpen, onClose, returnFocusRef, flight }) => {
  const navigate = useNavigate();
  const [fareAccordionOpen, setFareAccordionOpen] = useState(false);
  const [flightClassIndex, setFlightClassIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : returnFocusRef?.current;
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.querySelector<HTMLElement>('button')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
      } else if (event.key === 'Tab') {
        const focusable = [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')];
        if (!focusable.length) { event.preventDefault(); return; }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (previous?.isConnected) previous.focus();
    };
  }, [isOpen, returnFocusRef]);

  if (!isOpen) return null;

  const flightClasses = flight?.dealId ? [
    { name: flight.dealCabin ?? flight.travelClass ?? 'Economy', multiplier: 1, baseFare: flight.dealAdultBaseFare ?? 0 },
  ] : [
    { name: 'Economy', multiplier: 1, baseFare: 450000 },
    { name: 'Premium Economy', multiplier: 1.5, baseFare: 675000 },
    { name: 'Business', multiplier: 2.8, baseFare: 1260000 },
    { name: 'First Class', multiplier: 4.5, baseFare: 2025000 }
  ];

  const selectedClass = flightClasses[flightClassIndex];
  const taxesAndFees = flight?.dealId ? flight.dealAdultTaxes ?? 0 : 85000;
  const totalFare = selectedClass.baseFare + taxesAndFees;
  const tripType = flight?.tripType;
  const isReturn = tripType === 'Return';
  const layovers = flight?.layovers ?? [];

  const formatDate = (value?: string) => value && !Number.isNaN(new Date(value).getTime())
    ? new Date(value).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })
    : undefined;
  const outboundDate = formatDate(flight?.dealDepartureDate ?? flight?.departDate);
  const returnDate = formatDate(flight?.dealReturnDate ?? flight?.returnDate);
  const summaryOutboundSegment: DealSegment | undefined = flight?.stops === 0 && flight.airline && flight.flightNumber && flight.departureTime && flight.arrivalTime && flight.departureAirport && flight.arrivalAirport ? {
    id: 'result-outbound', airline: flight.airline, flightNumber: flight.flightNumber, operatingAirline: '',
    origin: flight.departureAirport, destination: flight.arrivalAirport,
    departureTime: flight.departureTime, departureDayOffset: 0, arrivalTime: flight.arrivalTime, arrivalDayOffset: 0,
    departureTerminal: '', arrivalTerminal: '', cabin: flight.travelClass ?? '', baggage: flight.baggage ?? '',
  } : undefined;
  const outboundSegments = flight?.dealOutboundSegments?.length ? flight.dealOutboundSegments : summaryOutboundSegment ? [summaryOutboundSegment] : [];
  const returnSegments = flight?.dealReturnSegments ?? [];

  const handleContinue = () => {
    onClose();
    if (flight?.dealId && flight.dealDepartureDate && flight.passengers) {
      const params = new URLSearchParams({
        deal: flight.dealId, depart: flight.dealDepartureDate,
        adults: String(flight.passengers.adults), children: String(flight.passengers.children), infants: String(flight.passengers.infants),
      });
      if (flight.dealReturnDate) params.set('return', flight.dealReturnDate);
      navigate(`/flights/checkout?${params}`);
      return;
    }
    navigate('/flights/checkout', {
      state: {
        tripType,
        isDomestic: flight?.isDomestic ?? false,
        from: flight?.from,
        to: flight?.to,
        departDate: flight?.departDate,
        returnDate: isReturn ? flight?.returnDate : '',
        travelClass: selectedClass.name,
        passengers: flight?.passengers,
        airline: flight?.airline,
        flightNumber: flight?.flightNumber,
        fare: selectedClass.baseFare,
        taxesAndFees,
        dealId: flight?.dealId,
        dealTitle: flight?.dealTitle,
        dealDepartureDate: flight?.dealDepartureDate,
        dealReturnDate: flight?.dealReturnDate,
        dealAdultPrice: flight?.dealAdultPrice,
      },
    });
  };

  const renderJourney = (title: string, date: string | undefined, segments: DealSegment[], journeyLayovers: typeof layovers) => {
    if (!segments.length) return null;
    return (
      <div className="bg-white rounded-2xl p-5 md:p-8 shadow-sm border border-slate-200">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-xl font-bold text-slate-800 uppercase tracking-wide">{title}</h3>
          {date && <p className="text-sm font-medium text-slate-500">{date}</p>}
        </div>
        <ol className="space-y-4">
          {segments.map((segment, index) => (
            <li key={segment.id}>
              <article className="rounded-xl border border-slate-200 p-4">
                {(segment.airline || segment.flightNumber) && <p className="mb-3 text-sm font-semibold text-slate-700">{[segment.airline, segment.flightNumber].filter(Boolean).join(' · ')}</p>}
                <div className="grid gap-3 sm:grid-cols-2">
                  {(segment.departureTime || segment.origin) && <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Departure</p>
                    <p className="mt-1 font-bold text-blue-950">{[segment.departureTime, segment.origin].filter(Boolean).join(' · ')}{segment.departureDayOffset > 0 ? ` · +${segment.departureDayOffset} day${segment.departureDayOffset === 1 ? '' : 's'}` : ''}</p>
                    {segment.departureTerminal && <p className="mt-1 text-xs text-slate-500">Terminal {segment.departureTerminal}</p>}
                  </div>}
                  {(segment.arrivalTime || segment.destination) && <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Arrival</p>
                    <p className="mt-1 font-bold text-blue-950">{[segment.arrivalTime, segment.destination].filter(Boolean).join(' · ')}{segment.arrivalDayOffset > 0 ? ` · +${segment.arrivalDayOffset} day${segment.arrivalDayOffset === 1 ? '' : 's'}` : ''}</p>
                    {segment.arrivalTerminal && <p className="mt-1 text-xs text-slate-500">Terminal {segment.arrivalTerminal}</p>}
                  </div>}
                </div>
                {segment.operatingAirline && <p className="mt-3 text-xs text-slate-600">Operated by {segment.operatingAirline}</p>}
                {segment.cabin && <p className="mt-2 text-xs text-slate-600">Cabin: {segment.cabin}</p>}
                {segmentBaggageText(segment).map(baggage => <p key={baggage} className="mt-2 flex items-center gap-2 text-xs text-slate-600"><BaggageClaim className="h-4 w-4 text-blue-900" />{baggage}</p>)}
              </article>
              {index < segments.length - 1 && journeyLayovers[index] && <p className="mx-4 my-2 rounded-lg bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">Layover at {journeyLayovers[index].airport} · {journeyLayovers[index].duration}</p>}
            </li>
          ))}
        </ol>
        {flight?.duration && title === 'OUTBOUND' && <p className="mt-5 border-t border-slate-100 pt-4 text-sm font-bold text-blue-900">Total journey duration: {flight.duration}</p>}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="flight-details-title" className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl my-8 relative overflow-hidden animate-fade-in flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="bg-blue-950 p-6 flex justify-between items-center text-white shrink-0 shadow-md relative z-20">
          <div>
            <h2 id="flight-details-title" className="text-xl font-extrabold flex items-center tracking-tight">
              <Plane className="w-5 h-5 mr-2 text-amber-500" /> Flight Itinerary & Details
            </h2>
            {(flight?.from || flight?.to || tripType) && <p className="text-blue-200 text-sm mt-1.5 font-medium">
              {[flight?.from, flight?.to].filter(Boolean).join(' to ')}{flight?.from && flight?.to && tripType ? <span className="mx-1.5 text-blue-400">•</span> : null}{tripType ?? ''}
            </p>}
          </div>
          <button type="button" aria-label="Close flight details" onClick={onClose} className="p-2.5 bg-white/10 hover:bg-white/20 rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 md:p-8 space-y-8 overflow-y-auto bg-slate-50 flex-grow">
          
          {/* Cabin Class Cards */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 shadow-sm">
            <div className="flex justify-between items-center mb-5">
              <h3 className="font-bold text-slate-800 flex items-center uppercase tracking-wider text-sm">
                Cabin Selection
              </h3>
              <span className="text-blue-900 font-black px-3 py-1 bg-blue-50 rounded-lg text-sm">{selectedClass.name}</span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {flightClasses.map((flightClass, index) => (
                <button
                  key={flightClass.name}
                  onClick={() => setFlightClassIndex(index)}
                  className={`text-left rounded-xl border p-4 transition-all relative overflow-hidden ${
                    flightClassIndex === index
                      ? 'border-blue-900 bg-blue-50 shadow-sm ring-1 ring-blue-900/10'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className={`font-bold ${flightClassIndex === index ? 'text-blue-950' : 'text-slate-700'}`}>
                      {flightClass.name}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 font-medium mb-0.5">Base fare</p>
                  <p className={`text-lg font-black ${flightClassIndex === index ? 'text-blue-900' : 'text-slate-800'}`}>
                    ₦{(flightClass.baseFare / 1000).toFixed(0)}k
                  </p>
                  {flightClassIndex === index && (
                    <div className="absolute top-0 right-0 border-t-[24px] border-l-[24px] border-t-blue-900 border-l-transparent">
                      <CheckCircle2 className="w-3 h-3 text-white absolute -top-[20px] -left-[14px]" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {renderJourney('OUTBOUND', outboundDate, outboundSegments, layovers)}
          {isReturn && returnSegments.length > 0 && renderJourney('RETURN', returnDate, returnSegments, [])}
          {(flight?.refundConditions || flight?.fareConditions) && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="text-sm font-bold uppercase tracking-wide text-slate-700">Fare conditions</h3>{flight.refundConditions && <p className="mt-2 text-sm text-slate-700">{flight.refundConditions}</p>}{flight.fareConditions && <p className="mt-2 text-sm text-slate-700">{flight.fareConditions}</p>}</section>}

          {/* Fare Breakdown Accordion */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white mt-6 shadow-sm">
            <button 
              onClick={() => setFareAccordionOpen(!fareAccordionOpen)}
              className="w-full bg-slate-50 p-5 flex justify-between items-center transition-colors hover:bg-slate-100"
            >
              <span className="font-bold text-slate-800 flex items-center text-sm uppercase tracking-wider">
                <Info className="w-4 h-4 mr-2 text-slate-400" /> Fare Breakdown
              </span>
              <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform ${fareAccordionOpen ? 'rotate-180' : ''}`} />
            </button>
            
            {fareAccordionOpen && (
              <div className="p-5 space-y-4 border-t border-slate-100 animate-fade-in">
                <div className="flex justify-between text-sm text-slate-600 font-medium">
                  <span>Adult Base Fare ({selectedClass.name}) x 1</span>
                  <span className="font-bold text-slate-800">₦{selectedClass.baseFare.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm text-slate-600 font-medium">
                  <span>Taxes, Fees & Airport Charges</span>
                  <span className="font-bold text-slate-800">₦{taxesAndFees.toLocaleString()}</span>
                </div>
                <div className="pt-4 mt-2 border-t border-slate-100 flex justify-between items-center">
                  <span className="font-black text-slate-800 uppercase tracking-wider text-xs">{flight?.dealId ? 'Price per adult' : 'Total Price'}</span>
                  <span className="font-black text-blue-900 text-xl">₦{totalFare.toLocaleString()}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="bg-white p-6 border-t border-slate-100 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0 rounded-b-3xl">
          <div className="flex flex-col items-center md:items-start w-full md:w-auto">
            <p className="text-[10px] text-slate-400 uppercase tracking-widest font-bold mb-0.5">{flight?.dealId ? 'Price per adult' : 'Total Amount'}</p>
            <p className="text-3xl md:text-4xl font-black text-blue-950 leading-none tracking-tight">₦{totalFare.toLocaleString()}</p>
          </div>
          <div className="flex gap-3 w-full md:w-auto">
            <button onClick={onClose} className="flex-1 md:flex-none px-6 py-4 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors text-sm">
              Cancel
            </button>
            <button onClick={handleContinue} className="flex-1 md:flex-none px-8 py-4 rounded-xl font-black text-slate-900 bg-amber-500 hover:bg-amber-600 shadow-lg shadow-amber-500/20 transition-all text-sm uppercase tracking-wide flex items-center justify-center">
              Continue to Book <ChevronRight className="w-4 h-4 ml-1" />
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

export default FlightDetailsModal;