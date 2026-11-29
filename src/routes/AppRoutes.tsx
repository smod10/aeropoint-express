import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';
import Home from '../pages/Home';
import Flights from '../pages/Flights';
import Hotels from '../pages/Hotels';
import Packages from '../pages/Packages';
import Visas from '../pages/Visas';
import VisaApplication from '../pages/VisaApplication';
import Umrah from '../pages/Umrah';
import Contact from '../pages/Contact';
import Study from '../pages/Study';
import FAQ from '../pages/FAQ';
import About from '../pages/About';
import PrivacyPolicy from '../pages/PrivacyPolicy';
import TermsOfService from '../pages/TermsOfService';
import CancellationPolicy from '../pages/CancellationPolicy';
import Blog from '../pages/Blog';
import BlogPost from '../pages/BlogPost';

// Search Results & Checkouts
import FlightSearchResults from '../pages/FlightSearchResults';
import FlightCheckout from '../pages/FlightCheckout';
import HotelSearchResults from '../pages/HotelSearchResults';
import LegacyHotelRedirect from '../pages/LegacyHotelRedirect';
import HotelDealDetails from '../pages/HotelDealDetails';
import HotelDealCheckout from '../pages/HotelDealCheckout';
import HotelDealConfirmation from '../pages/HotelDealConfirmation';
import PackageDetails from '../pages/PackageDetails';
import PackageCheckout from '../pages/PackageCheckout';
import PackageDealDetails from '../pages/PackageDealDetails';
import PackageDealCheckout from '../pages/PackageDealCheckout';
import PackageDealConfirmation from '../pages/PackageDealConfirmation';
import AdminTours from '../pages/AdminTours';
import Auth from '../pages/Auth';
import EmailVerification from '../pages/EmailVerification.tsx';
import CustomerDashboard from '../pages/CustomerDashboard.tsx';
import BookingDetails from '../pages/BookingDetails';
import BalancePayment from '../pages/BalancePayment.tsx';
import EditProfile from '../pages/EditProfile';

const AppRoutes: React.FC = () => {
  return (
    <Router>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Home />} />

          <Route path="/flights" element={<Flights />} />
          <Route path="/flights/search" element={<FlightSearchResults />} />
          <Route path="/flights/checkout" element={<FlightCheckout />} />

          <Route path="/hotels" element={<Hotels />} />
          <Route path="/hotels/search" element={<HotelSearchResults />} />
          <Route path="/hotels/details" element={<LegacyHotelRedirect />} />
          <Route path="/hotels/details/:id" element={<LegacyHotelRedirect />} />
          <Route path="/hotels/checkout" element={<LegacyHotelRedirect />} />
          <Route path="/hotels/checkout/:id" element={<LegacyHotelRedirect />} />
          <Route path="/hotels/deals/:id" element={<HotelDealDetails />} />
          <Route path="/hotels/deals/:id/checkout" element={<HotelDealCheckout />} />
          <Route path="/hotels/deal-confirmation/:id" element={<HotelDealConfirmation />} />

          <Route path="/packages" element={<Packages />} />
          <Route path="/packages/details" element={<PackageDetails />} />
          <Route path="/packages/details/:slug" element={<PackageDetails />} />
          <Route path="/packages/checkout" element={<PackageCheckout />} />
          <Route path="/packages/deals/:id" element={<PackageDealDetails />} />
          <Route path="/packages/deals/:id/checkout" element={<PackageDealCheckout />} />
          <Route path="/packages/deal-confirmation/:id" element={<PackageDealConfirmation />} />
          <Route path="/admin/tours" element={<AdminTours />} />

          <Route path="/visas" element={<Visas />} />
          <Route path="/visas/apply" element={<VisaApplication />} />
          <Route path="/umrah" element={<Umrah />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/study" element={<Study />} />
          <Route path="/faq" element={<FAQ />} />
          <Route path="/about" element={<About />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<TermsOfService />} />
          <Route path="/cancellations" element={<CancellationPolicy />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<BlogPost />} />

          <Route path="/auth" element={<Auth />} />
          <Route path="/auth/verify" element={<EmailVerification />} />
          <Route path="/dashboard" element={<CustomerDashboard />} />
          <Route path="/dashboard/profile" element={<EditProfile />} />
          <Route path="/dashboard/bookings/:reference" element={<BookingDetails />} />
          <Route path="/dashboard/bookings/:reference/pay" element={<BalancePayment />} />
        </Route>
      </Routes>
    </Router>
  );
};

export default AppRoutes;