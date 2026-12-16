import { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { CartProvider } from './context/CartContext';
import { SiteSettingsProvider } from './context/SiteSettingsContext';
import { initFirebaseAnalytics } from './firebase/firebaseApp';
import Navbar from './components/Navbar';
import CartDrawer from './components/CartDrawer';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';

const ShopPage = lazy(() => import('./pages/ShopPage'));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'));
const StoryPage = lazy(() => import('./pages/StoryPage'));
const RecipesPage = lazy(() => import('./pages/RecipesPage'));
const LabReportsPage = lazy(() => import('./pages/LabReportsPage'));
const ReviewsPage = lazy(() => import('./pages/ReviewsPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const TrackOrderPage = lazy(() => import('./pages/TrackOrderPage'));
const AdminApp = lazy(() => import('./admin/AdminApp'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function StorefrontRoutes() {
  const location = useLocation();
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: '50vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--forest-800)',
            fontWeight: 600,
          }}
        >
          Loading Pure देसी...
        </div>
      }
    >
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<HomePage />} />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/product/:slug" element={<ProductDetailPage />} />
          <Route path="/our-story" element={<StoryPage />} />
          <Route path="/recipes" element={<RecipesPage />} />
          <Route path="/lab-reports" element={<LabReportsPage />} />
          <Route path="/reviews" element={<ReviewsPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/track-order" element={<TrackOrderPage />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </AnimatePresence>
    </Suspense>
  );
}

function AppShell() {
  const { pathname } = useLocation();
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');

  if (isAdminRoute) {
    return (
      <Suspense
        fallback={
          <div
            style={{
              minHeight: '100vh',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: '#0e2c1d',
              color: '#f6dfad',
              fontWeight: 600,
            }}
          >
            Loading Pure देसी Admin Panel...
          </div>
        }
      >
        <AdminApp />
      </Suspense>
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar />
      <CartDrawer />
      <main style={{ flex: 1 }}>
        <StorefrontRoutes />
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  useEffect(() => {
    initFirebaseAnalytics();
  }, []);

  return (
    <BrowserRouter>
      <SiteSettingsProvider>
        <CartProvider>
          <ScrollToTop />
          <AppShell />
        </CartProvider>
      </SiteSettingsProvider>
    </BrowserRouter>
  );
}
