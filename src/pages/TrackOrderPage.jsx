import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, Package, Truck, CheckCircle2, Clock, Bell, Star } from 'lucide-react';
import { api } from '../api/client';
import { requestFcmToken } from '../firebase/firebaseApp';

const STEPS = [
  { key: 'placed', label: 'Order Placed', icon: Clock },
  { key: 'packed', label: 'Bilona Glass-Packed', icon: Package },
  { key: 'shipped', label: 'Shiprocket Dispatched', icon: Truck },
  { key: 'delivered', label: 'Delivered', icon: CheckCircle2 },
];

export default function TrackOrderPage() {
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [alertSubscribed, setAlertSubscribed] = useState(false);

  const handleEnableTrackingAlerts = async () => {
    if (!result?.order) return;
    try {
      const cfg = await api.getNotificationConfig().catch(() => ({}));
      const token = await requestFcmToken(cfg?.vapidKey || '');
      await api.registerFcmToken({
        token,
        role: 'customer',
        orderNumber: result.order.orderNumber,
        email: result.order.shippingAddress?.email || '',
        deviceLabel: 'Order Tracker Browser',
      });
      setAlertSubscribed(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const runSearch = async (qVal) => {
    const trimmed = String(qVal || '').trim();
    if (!trimmed) return;
    setLoading(true);
    setError('');
    try {
      const data = await api.trackOrder(trimmed);
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err.message || 'Order not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      runSearch(initialQuery);
    }
  }, [initialQuery]);

  const handleSubmit = (e) => {
    e.preventDefault();
    runSearch(query);
  };

  const statusOrder = ['placed', 'packed', 'shipped', 'in_transit', 'delivered'];
  const currentIdx = result?.order
    ? Math.max(0, statusOrder.indexOf(result.order.orderStatus))
    : 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="section-pad"
      style={{ paddingTop: '3rem' }}
    >
      <div className="container" style={{ maxWidth: '820px' }}>
        <div style={{ textAlign: 'center', marginBottom: '2.2rem' }}>
          <span className="eyebrow">Shiprocket Live Tracking</span>
          <h1 className="section-title">Track Your Pure देसी Parcel</h1>
          <p className="section-subtitle" style={{ margin: '0 auto' }}>
            Enter your Order Number (e.g. <code>PD-123456</code>) or Shiprocket AWB Tracking Code.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{
            display: 'flex',
            gap: '0.7rem',
            padding: '0.6rem',
            borderRadius: '999px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-warm)',
            boxShadow: 'var(--shadow-soft)',
            marginBottom: '2rem',
          }}
        >
          <div style={{ position: 'relative', flex: 1 }}>
            <Search
              size={18}
              color="#6e6659"
              style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Order Number or AWB Code..."
              style={{
                width: '100%',
                border: 'none',
                background: 'transparent',
                padding: '0.75rem 1rem 0.75rem 2.7rem',
                fontSize: '0.96rem',
                outline: 'none',
              }}
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Searching...' : 'Track Order'}
          </button>
        </form>

        {error && (
          <div
            style={{
              padding: '1rem 1.25rem',
              borderRadius: '16px',
              background: '#fdecec',
              color: '#9c2b2b',
              textAlign: 'center',
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        )}

        {result?.order && (
          <div
            style={{
              padding: '2rem',
              borderRadius: '24px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-warm)',
              boxShadow: 'var(--shadow-soft)',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: '1rem',
                paddingBottom: '1.2rem',
                borderBottom: '1px solid var(--border-warm)',
                marginBottom: '1.5rem',
              }}
            >
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)' }}>Order Number</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--forest-800)' }}>
                  {result.order.orderNumber}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)' }}>Shiprocket AWB</div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--gold-600)' }}>
                  {result.order.shiprocketInfo?.awbCode || 'Pending Assignment'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)' }}>Courier</div>
                <div style={{ fontSize: '1rem', fontWeight: 600 }}>
                  {result.order.shiprocketInfo?.courierName || 'Pure Desi Dispatch'}
                </div>
              </div>
            </div>

            {/* Milestones */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: '1rem',
                marginBottom: '1.5rem',
              }}
            >
              {STEPS.map((st, idx) => {
                const Icon = st.icon;
                const active = currentIdx >= idx;
                return (
                  <div
                    key={st.key}
                    style={{
                      padding: '1rem',
                      borderRadius: '16px',
                      background: active ? 'var(--bg-parchment)' : 'var(--bg-ivory)',
                      border: active
                        ? '1.5px solid var(--forest-800)'
                        : '1px solid var(--border-warm)',
                      opacity: active ? 1 : 0.55,
                    }}
                  >
                    <Icon size={20} color={active ? '#143d29' : '#6e6659'} />
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', marginTop: '0.45rem', color: 'var(--forest-800)' }}>
                      {st.label}
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ fontSize: '0.88rem', color: 'var(--ink-700)', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.8rem' }}>
              <div>
                <strong>Delivery Destination:</strong> {result.order.shippingAddress.fullName},{' '}
                {result.order.shippingAddress.city}, {result.order.shippingAddress.state} -{' '}
                {result.order.shippingAddress.pincode}
              </div>
              <button
                type="button"
                onClick={handleEnableTrackingAlerts}
                className="btn-outline"
                style={{ padding: '0.45rem 0.9rem', fontSize: '0.8rem' }}
              >
                <Bell size={14} />
                {alertSubscribed ? 'Live Push Updates Active' : 'Get Live Push Updates'}
              </button>
            </div>

            {result.order.orderStatus !== 'cancelled' && (
              <div
                style={{
                  marginTop: '1.5rem',
                  padding: '1.2rem 1.4rem',
                  borderRadius: '18px',
                  background: result.order.orderStatus === 'delivered' ? '#e7f4ec' : 'var(--bg-parchment)',
                  border: '1px solid var(--border-warm)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, color: 'var(--forest-800)', fontSize: '1rem' }}>
                    {result.order.orderStatus === 'delivered'
                      ? 'Order Delivered! How was your Pure देसी experience?'
                      : 'Enjoying Pure देसी? Share your feedback'}
                  </div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--ink-700)', marginTop: '0.2rem' }}>
                    Leave a verified purchase review for Order #{result.order.orderNumber}.
                  </div>
                </div>
                <Link
                  to={`/reviews?order=${result.order.orderNumber}`}
                  className="btn-gold"
                  style={{ padding: '0.55rem 1.1rem', fontSize: '0.86rem' }}
                >
                  <Star size={15} /> Write a Review
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
