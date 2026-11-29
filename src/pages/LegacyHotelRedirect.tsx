import { Navigate, useLocation, useParams } from 'react-router-dom';
import { sampleHotelDeals } from '../data/hotelDeals';

const legacyHotelIds: Record<string, string> = {
  '1': 'hotel-london',
  '2': 'seed-hotel-paddington',
  '3': 'seed-hotel-strand',
};

export default function LegacyHotelRedirect() {
  const { id } = useParams();
  const location = useLocation();
  const state = location.state as { hotel?: { id?: number | string }; hotelId?: number | string } | null;
  const params = new URLSearchParams(location.search);
  const oldId = id ?? params.get('id') ?? params.get('hotelId') ?? state?.hotel?.id ?? state?.hotelId;
  const dealId = oldId === undefined || oldId === null ? undefined : legacyHotelIds[String(oldId)];
  if (dealId && sampleHotelDeals.some(deal => deal.id === dealId)) {
    return <Navigate replace to={`/hotels/deals/${dealId}`} />;
  }
  const notice = oldId === undefined || oldId === null
    ? 'Choose your dates and guests to find a hotel.'
    : 'This hotel could not be found. Please search for another stay.';
  return <Navigate replace to="/hotels/search" state={{ notice }} />;
}
