import { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  BookOpen,
  Sliders,
  Inbox,
  Bell,
  ShieldCheck,
  LogOut,
  RefreshCw,
  ExternalLink,
  Menu,
  X,
  Star,
  Newspaper,
  Gift,
  MessageCircle,
} from 'lucide-react';
import { api, getAdminToken, setAdminToken } from '../api/client';
import { useSiteSettings } from '../context/SiteSettingsContext';
import {
  getExistingFcmTokenIfGranted,
  playOrderAlertChime,
  requestFcmToken,
  subscribeForegroundMessages,
} from '../firebase/firebaseApp';
import AdminLogin from './AdminLogin';
import AdminOverview from './AdminOverview';
import AdminOrders from './AdminOrders';
import AdminProducts from './AdminProducts';
import AdminRecipes from './AdminRecipes';
import AdminBlogs from './AdminBlogs';
import AdminSiteCMS from './AdminSiteCMS';
import AdminInbox from './AdminInbox';
import AdminReviews from './AdminReviews';
import AdminNotifications from './AdminNotifications';
import AdminLoyaltyRewards from './AdminLoyaltyRewards';
import AdminWhatsApp from './AdminWhatsApp';
import AdminAccount from './AdminAccount';

const NAV_ITEMS = [
  { id: 'overview', path: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'orders', path: '/admin/orders', label: 'Orders & Shiprocket', icon: ShoppingBag },
  { id: 'loyalty', path: '/admin/loyalty', label: 'Loyalty Rewards', icon: Gift },
  { id: 'whatsapp', path: '/admin/whatsapp', label: 'Settings > WhatsApp', icon: MessageCircle },
  { id: 'products', path: '/admin/products', label: 'Products & Stock', icon: Package },
  { id: 'recipes', path: '/admin/recipes', label: 'Recipes', icon: BookOpen },
  { id: 'blogs', path: '/admin/blogs', label: 'Blog & Articles', icon: Newspaper },
  { id: 'reviews', path: '/admin/reviews', label: 'Customer Reviews', icon: Star },
  { id: 'cms', path: '/admin/cms', label: 'Website CMS & Shipping', icon: Sliders },
  { id: 'inbox', path: '/admin/inbox', label: 'Inquiries & Subscribers', icon: Inbox },
  { id: 'notifications', path: '/admin/notifications', label: 'Order Alerts & Push', icon: Bell },
  { id: 'account', path: '/admin/account', label: 'Account & Security', icon: ShieldCheck },
];

function tabFromPath(pathname) {
  const clean = pathname.replace(/\/+$/, '');
  const found = NAV_ITEMS.find((n) => n.path === clean);
  return found ? found.id : 'overview';
}

export default function AdminApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const { settings, refreshSettings } = useSiteSettings();

  const [token, setToken] = useState(getAdminToken());
  const [adminUser, setAdminUser] = useState(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [blogs, setBlogs] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [subscribers, setSubscribers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [pushActive, setPushActive] = useState(false);
  const knownOrderIdsRef = useRef(null);
  const knownStatsRef = useRef(null);

  const activeTab = tabFromPath(location.pathname);

  const notify = useCallback((message, isError = false) => {
    setToast({ message, isError });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  }, []);

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [meRes, s, o, p, r, b, i, sub, rev] = await Promise.all([
        api.getAdminMe(),
        api.getAdminStats(),
        api.getAllOrders(),
        api.getProducts(true),
        api.getRecipes(true),
        api.getBlogs(true).catch(() => []),
        api.getAllInquiries(),
        api.getSubscribers(),
        api.getAdminReviews(),
      ]);
      setAdminUser(meRes.user);
      setStats(s);
      setOrders(o);
      setProducts(p);
      setRecipes(r);
      setBlogs(Array.isArray(b) ? b : []);
      setInquiries(i);
      setSubscribers(sub);
      setReviews(Array.isArray(rev) ? rev : []);
      if (s) {
        knownStatsRef.current = {
          totalOrders: s.totalOrders ?? o.length,
          reviewCount: s.reviewCount ?? (Array.isArray(rev) ? rev.length : 0),
          newInquiryCount: s.newInquiryCount ?? 0,
        };
      }
    } catch (err) {
      if (err?.status === 401 || err.message.includes('401') || err.message.toLowerCase().includes('token')) {
        setAdminToken('');
        setToken('');
      } else {
        notify(err.message, true);
      }
    } finally {
      setLoading(false);
    }
  }, [token, notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Register granted FCM token, listen to foreground pushes, and lightly poll stats every 90s when tab is visible
  useEffect(() => {
    if (!token) return;
    let active = true;
    let unsubForeground = () => {};

    (async () => {
      try {
        const cfg = await api.getNotificationConfig().catch(() => ({}));
        const existingToken = await getExistingFcmTokenIfGranted(cfg?.vapidKey || '');
        if (existingToken && active) {
          await api.registerFcmToken({
            token: existingToken,
            role: 'admin',
            deviceLabel: `Admin (${navigator.platform || 'Web'})`,
          });
          setPushActive(true);
        }
        unsubForeground = await subscribeForegroundMessages((payload) => {
          const title = payload?.notification?.title || payload?.data?.title || 'Pure देसी Alert';
          const body = payload?.notification?.body || payload?.data?.body || '';
          playOrderAlertChime();
          notify(`${title}${body ? ` — ${body}` : ''}`);
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            new Notification(title, { body, icon: '/logo.png' });
          }
          loadAll();
        });
      } catch {
        // Non-blocking fallback when push is unsupported or denied
      }
    })();

    const pollTimer = setInterval(async () => {
      if (typeof document !== 'undefined' && document.hidden) {
        return;
      }
      try {
        const latestStats = await api.getAdminStats();
        if (!active || !latestStats) return;

        const prev = knownStatsRef.current;
        if (prev) {
          const newOrders = (latestStats.totalOrders ?? 0) - (prev.totalOrders ?? 0);
          const newReviews = (latestStats.reviewCount ?? 0) - (prev.reviewCount ?? 0);
          const newInquiries = (latestStats.newInquiryCount ?? 0) - (prev.newInquiryCount ?? 0);

          if (newOrders > 0 || newReviews > 0 || newInquiries > 0) {
            playOrderAlertChime();
            if (newOrders > 0) notify(`${newOrders} new order(s) received!`);
            else if (newReviews > 0) notify(`${newReviews} new customer review(s) submitted!`);
            else if (newInquiries > 0) notify(`${newInquiries} new contact inquiry received!`);
            loadAll();
          }
        }

        knownStatsRef.current = {
          totalOrders: latestStats.totalOrders ?? 0,
          reviewCount: latestStats.reviewCount ?? 0,
          newInquiryCount: latestStats.newInquiryCount ?? 0,
        };
      } catch (err) {
        if (err?.status === 401 || err?.message?.toLowerCase().includes('token')) {
          setAdminToken('');
          setToken('');
        }
      }
    }, 90000);

    const onUnauthorized = () => {
      setAdminToken('');
      setToken('');
    };
    window.addEventListener('puredesi:admin-unauthorized', onUnauthorized);

    return () => {
      active = false;
      clearInterval(pollTimer);
      window.removeEventListener('puredesi:admin-unauthorized', onUnauthorized);
      if (typeof unsubForeground === 'function') unsubForeground();
    };
  }, [token, notify, loadAll]);

  useEffect(() => {
    if (orders.length > 0 && !knownOrderIdsRef.current) {
      knownOrderIdsRef.current = new Set(orders.map((o) => o._id));
    }
  }, [orders]);

  const handleEnableAdminPush = async () => {
    try {
      const cfg = await api.getNotificationConfig().catch(() => ({}));
      const fcmToken = await requestFcmToken(cfg?.vapidKey || '');
      await api.registerFcmToken({
        token: fcmToken,
        role: 'admin',
        deviceLabel: `Admin (${navigator.platform || 'Web'})`,
      });
      setPushActive(true);
      playOrderAlertChime();
      notify('Incoming order push alerts enabled!');
    } catch (err) {
      notify(err.message, true);
    }
  };

  const [reviewsSeenAt, setReviewsSeenAt] = useState(
    () => localStorage.getItem('puredesi_admin_reviews_seen_at') || ''
  );

  const handleNavigate = (tabId) => {
    if (tabId === 'reviews') {
      const nowIso = new Date().toISOString();
      localStorage.setItem('puredesi_admin_reviews_seen_at', nowIso);
      setReviewsSeenAt(nowIso);
    }
    const target = NAV_ITEMS.find((n) => n.id === tabId);
    navigate(target ? target.path : '/admin');
    setMobileNavOpen(false);
  };

  const handleLogout = () => {
    setAdminToken('');
    setToken('');
    setAdminUser(null);
  };

  if (!token) {
    return (
      <AdminLogin
        onSuccess={(newToken, user) => {
          setToken(newToken);
          setAdminUser(user);
        }}
      />
    );
  }

  const newOrdersCount = orders.filter(
    (o) => o.orderStatus === 'placed' || o.orderStatus === 'packed'
  ).length;
  const newReviewsCount = reviews.filter((r) => {
    if (!reviewsSeenAt) return true;
    const createdMs = new Date(r.createdAt || 0).getTime();
    const seenMs = new Date(reviewsSeenAt).getTime();
    return Number.isFinite(createdMs) && createdMs > seenMs;
  }).length;
  const newInquiriesCount = inquiries.filter((i) => i.status === 'new').length;

  const badgeCounts = {
    orders: newOrdersCount,
    reviews: newReviewsCount,
    inbox: newInquiriesCount,
  };

  const currentItem = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  const sidebarContent = (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div
        style={{
          padding: '1.35rem 1.25rem',
          borderBottom: '1px solid rgba(246, 223, 173, 0.16)',
        }}
      >
        <div
          style={{
            display: 'inline-block',
            background: '#fbf7ee',
            padding: '0.35rem 0.75rem',
            borderRadius: '12px',
            marginBottom: '0.6rem',
          }}
        >
          <img src={settings.media?.logo || '/logo.png'} alt="Pure देसी" style={{ height: '38px', width: 'auto' }} />
        </div>
        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#e5a93b', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          Admin Control Center
        </div>
      </div>

      <nav style={{ flex: 1, padding: '1rem 0.75rem', display: 'grid', gap: '0.35rem', alignContent: 'start' }}>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                width: '100%',
                textAlign: 'left',
                padding: '0.72rem 0.95rem',
                borderRadius: '12px',
                border: 'none',
                background: active ? 'rgba(229, 169, 59, 0.18)' : 'transparent',
                color: active ? '#f6dfad' : '#d7cdb8',
                fontWeight: active ? 700 : 500,
                fontSize: '0.88rem',
                cursor: 'pointer',
              }}
            >
              <Icon size={17} color={active ? '#e5a93b' : '#b6ac98'} />
              <span style={{ flex: 1 }}>{item.label}</span>
              {badgeCounts[item.id] > 0 && (
                <span
                  style={{
                    minWidth: '20px',
                    height: '20px',
                    padding: '0 6px',
                    borderRadius: '999px',
                    background: '#e5a93b',
                    color: '#3d0b14',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {badgeCounts[item.id]}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div style={{ padding: '1rem', borderTop: '1px solid rgba(246, 223, 173, 0.16)', display: 'grid', gap: '0.55rem' }}>
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.45rem',
            padding: '0.58rem 0.85rem',
            borderRadius: '10px',
            border: '1px solid rgba(246, 223, 173, 0.25)',
            color: '#f6dfad',
            fontSize: '0.8rem',
            fontWeight: 600,
          }}
        >
          <ExternalLink size={14} /> Open Storefront
        </a>
        <button
          type="button"
          onClick={handleLogout}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.45rem',
            padding: '0.58rem 0.85rem',
            borderRadius: '10px',
            border: 'none',
            background: 'rgba(156, 43, 43, 0.25)',
            color: '#ffd5d5',
            fontSize: '0.8rem',
            fontWeight: 600,
          }}
        >
          <LogOut size={14} /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div style={{ minHeight: '100vh', display: 'flex', background: 'var(--bg-ivory)' }}>
      {/* Desktop Sidebar */}
      <aside
        className="admin-sidebar"
        style={{
          width: '260px',
          flexShrink: 0,
          background: 'var(--forest-900)',
          color: '#fbf7ee',
          position: 'sticky',
          top: 0,
          height: '100vh',
        }}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100,
            display: 'flex',
          }}
        >
          <div style={{ width: '265px', background: 'var(--forest-900)', height: '100%' }}>
            {sidebarContent}
          </div>
          <div
            onClick={() => setMobileNavOpen(false)}
            style={{ flex: 1, background: 'rgba(0,0,0,0.45)' }}
          />
        </div>
      )}

      {/* Main Content */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <header
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 40,
            background: 'rgba(251, 247, 238, 0.94)',
            backdropFilter: 'blur(10px)',
            borderBottom: '1px solid var(--border-warm)',
            padding: '0.9rem 1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              type="button"
              className="admin-mobile-toggle"
              onClick={() => setMobileNavOpen((o) => !o)}
              style={{
                display: 'none',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-warm)',
                borderRadius: '10px',
                padding: '0.45rem',
                color: 'var(--forest-800)',
              }}
              aria-label="Toggle Admin Menu"
            >
              {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.45rem', color: 'var(--forest-800)' }}>
                {currentItem.label}
              </h1>
              <div style={{ fontSize: '0.76rem', color: 'var(--ink-500)' }}>
                {adminUser?.email || 'admin@puredesi.in'} • Live Laravel Sync
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            {!pushActive && (
              <button
                type="button"
                onClick={handleEnableAdminPush}
                className="btn-primary"
                style={{ padding: '0.48rem 0.9rem', fontSize: '0.78rem' }}
              >
                <Bell size={14} /> Enable Order Alerts
              </button>
            )}
            <button
              type="button"
              onClick={loadAll}
              disabled={loading}
              className="btn-outline"
              style={{ padding: '0.48rem 0.95rem', fontSize: '0.8rem' }}
            >
              <RefreshCw size={14} className={loading ? 'spin-icon' : ''} />
              {loading ? 'Syncing...' : 'Refresh'}
            </button>
          </div>
        </header>

        <main style={{ padding: '1.5rem', maxWidth: '1240px', width: '100%', margin: '0 auto' }}>
          {toast && (
            <div
              style={{
                position: 'fixed',
                bottom: '1.25rem',
                right: '1.25rem',
                zIndex: 120,
                padding: '0.78rem 1.2rem',
                borderRadius: '12px',
                background: toast.isError ? '#9c2b2b' : '#5c111e',
                color: '#fff',
                fontWeight: 600,
                fontSize: '0.86rem',
                boxShadow: '0 12px 28px rgba(0,0,0,0.22)',
              }}
            >
              {toast.message}
            </div>
          )}

          {activeTab === 'overview' && (
            <AdminOverview
              stats={stats}
              orders={orders}
              products={products}
              reviews={reviews}
              newOrdersCount={newOrdersCount}
              newReviewsCount={newReviewsCount}
              newInquiriesCount={newInquiriesCount}
              onNavigate={handleNavigate}
            />
          )}
          {activeTab === 'orders' && (
            <AdminOrders orders={orders} onRefresh={loadAll} notify={notify} />
          )}
          {activeTab === 'loyalty' && (
            <AdminLoyaltyRewards notify={notify} />
          )}
          {activeTab === 'whatsapp' && (
            <AdminWhatsApp notify={notify} />
          )}
          {activeTab === 'products' && (
            <AdminProducts
              products={products}
              categories={settings.categories || []}
              onRefresh={loadAll}
              notify={notify}
            />
          )}
          {activeTab === 'recipes' && (
            <AdminRecipes recipes={recipes} onRefresh={loadAll} notify={notify} />
          )}
          {activeTab === 'blogs' && (
            <AdminBlogs blogs={blogs} onRefresh={loadAll} notify={notify} />
          )}
          {activeTab === 'reviews' && (
            <AdminReviews reviews={reviews} onRefresh={loadAll} notify={notify} />
          )}
          {activeTab === 'cms' && (
            <AdminSiteCMS
              settings={settings}
              onSaved={async () => {
                await refreshSettings();
                await loadAll();
              }}
              notify={notify}
            />
          )}
          {activeTab === 'inbox' && (
            <AdminInbox
              inquiries={inquiries}
              subscribers={subscribers}
              onRefresh={loadAll}
              notify={notify}
            />
          )}
          {activeTab === 'notifications' && (
            <AdminNotifications notify={notify} />
          )}
          {activeTab === 'account' && (
            <AdminAccount adminUser={adminUser} notify={notify} />
          )}
        </main>
      </div>

      <style>{`
        @media (max-width: 960px) {
          .admin-sidebar {
            display: none !important;
          }
          .admin-mobile-toggle {
            display: inline-flex !important;
          }
        }
      `}</style>
    </div>
  );
}
