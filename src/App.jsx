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

function lazyWithRetry(importer) {
  return lazy(() =>
    importer().catch((err) => {
      const reloadedKey = 'puredesi_chunk_reloaded';
      if (!sessionStorage.getItem(reloadedKey)) {
        sessionStorage.setItem(reloadedKey, '1');
        window.location.reload();
        return new Promise(() => {});
      }
      sessionStorage.removeItem(reloadedKey);
      throw err;
    })
  );
}

const ShopPage = lazyWithRetry(() => import('./pages/ShopPage'));
const ProductDetailPage = lazyWithRetry(() => import('./pages/ProductDetailPage'));
const StoryPage = lazyWithRetry(() => import('./pages/StoryPage'));
const RecipesPage = lazyWithRetry(() => import('./pages/RecipesPage'));
const BlogPage = lazyWithRetry(() => import('./pages/BlogPage'));
const BlogDetailPage = lazyWithRetry(() => import('./pages/BlogDetailPage'));
const LabReportsPage = lazyWithRetry(() => import('./pages/LabReportsPage'));
const ReviewsPage = lazyWithRetry(() => import('./pages/ReviewsPage'));
const ContactPage = lazyWithRetry(() => import('./pages/ContactPage'));
const CheckoutPage = lazyWithRetry(() => import('./pages/CheckoutPage'));
const TrackOrderPage = lazyWithRetry(() => import('./pages/TrackOrderPage'));
const MyRewardsPage = lazyWithRetry(() => import('./pages/MyRewardsPage'));
const RewardLandingPage = lazyWithRetry(() => import('./pages/RewardLandingPage'));
const AdminApp = lazyWithRetry(() => import('./admin/AdminApp'));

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
          <Route path="/blog" element={<BlogPage />} />
          <Route path="/blog/:slug" element={<BlogDetailPage />} />
          <Route path="/lab-reports" element={<LabReportsPage />} />
          <Route path="/reviews" element={<ReviewsPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/track-order" element={<TrackOrderPage />} />
          <Route path="/track-order/:orderId" element={<TrackOrderPage />} />
          <Route path="/my-rewards" element={<MyRewardsPage />} />
          <Route path="/reward" element={<RewardLandingPage />} />
          <Route path="/reward/:code" element={<RewardLandingPage />} />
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
