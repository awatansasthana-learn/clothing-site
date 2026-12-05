import { useEffect } from 'react';
import {
  BrowserRouter,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { WishlistDrawer } from './components/WishlistDrawer';
import { QuickViewModal } from './components/QuickViewModal';
import { SearchOverlay } from './components/SearchOverlay';
import { AnalyticsTracker } from './components/AnalyticsTracker';
import { HomePage } from './pages/HomePage';
import { CollectionPage } from './pages/CollectionPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ShowroomPage } from './pages/ShowroomPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { AccountPage } from './pages/AccountPage';
import { AdminPortalPage } from './pages/admin/AdminPortalPage';
import {
  AboutPage,
  ContactPage,
  FaqPage,
  PolicyPage,
} from './pages/InfoPages';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function ToastBanner() {
  const { toast } = useStore();
  if (!toast) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 bg-[#30251F] text-[#FFFCF8] border border-[#B69A68]/60 shadow-xl text-xs tracking-wide"
    >
      {toast}
    </div>
  );
}

function AppShell() {
  const location = useLocation();
  const isShowroom = location.pathname === '/showroom';
  const isAdmin =
    location.pathname === '/admin' || location.pathname.startsWith('/admin/');

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#30251F] overflow-x-clip">
      <ScrollToTop />
      {!isAdmin && <AnalyticsTracker />}
      {!isShowroom && !isAdmin && <Header />}

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/collections" element={<CollectionPage />} />
          <Route path="/collections/:slug" element={<CollectionPage />} />
          <Route path="/products/:slug" element={<ProductDetailPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/showroom" element={<ShowroomPage />} />
          <Route path="/track-order" element={<TrackOrderPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/policies/:slug" element={<PolicyPage />} />
          <Route path="/admin" element={<AdminPortalPage />} />
          <Route path="/admin/*" element={<AdminPortalPage />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </main>

      {!isShowroom && !isAdmin && <Footer />}

      {!isAdmin && (
        <>
          <CartDrawer />
          <WishlistDrawer />
          <QuickViewModal />
          <SearchOverlay />
          <ToastBanner />
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <AppShell />
      </StoreProvider>
    </BrowserRouter>
  );
}
