import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, Package, Truck, CheckCircle2, Clock, Bell, Star, History, MapPin, Gift } from 'lucide-react';
import { api } from '../api/client';
import { requestFcmToken } from '../firebase/firebaseApp';
import SeoHead from '../components/SeoHead';

const STEPS = [
  { key: 'placed', label: 'Order Placed', icon: Clock },
  { key: 'packed', label: 'Bilona Glass-Packed', icon: Package },
  { key: 'shipped', label: 'Dispatched', icon: Truck },
  { key: 'delivered', label: 'Delivered', icon: CheckCircle2 },
];

function loadSavedOrders() {
  try {
    const raw = localStorage.getItem('puredesi_my_orders');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function TrackOrderPage() {
  const [searchParams] = useSearchParams();
  const { orderId: routeOrderId } = useParams();
  const initialQuery = routeOrderId || searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState(null);
  const [historyOrders, setHistoryOrders] = useState(loadSavedOrders);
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

  const syncSavedOrders = useCallback(async () => {
    const saved = loadSavedOrders();
    const numbers = saved.map((o) => o.orderNumber).filter(Boolean);
    if (numbers.length === 0) return;
    try {
      const data = await api.getOrderHistory({ numbers });
      if (Array.isArray(data.orders) && data.orders.length > 0) {
        setHistoryOrders(data.orders);
        localStorage.setItem('puredesi_my_orders', JSON.stringify(data.orders.slice(0, 20)));
      }
    } catch {
      // Keep local snapshot if offline
    }
  }, []);

  const runSearch = useCallback(async (qVal) => {
    const trimmed = String(qVal || '').trim();
    if (!trimmed) return;
    setLoading(true);
    setError('');
    setAlertSubscribed(false);

    const digitsOnly = trimmed.replace(/\D+/g, '');
    const isContactSearch =
      trimmed.includes('@') || (digitsOnly.length >= 8 && !trimmed.toUpperCase().startsWith('PD'));

    try {
      if (isContactSearch) {
        const data = await api.getOrderHistory({ contact: trimmed });
        const found = Array.isArray(data.orders) ? data.orders : [];
        if (found.length === 0) {
          setError('No orders found for this email or phone number.');
          setResult(null);
        } else {
          setHistoryOrders(found);
          localStorage.setItem('puredesi_my_orders', JSON.stringify(found.slice(0, 20)));
          const first = await api.trackOrder(found[0].orderNumber).catch(() => ({ order: found[0] }));
          setResult(first);
        }
      } else {
        const data = await api.trackOrder(trimmed);
        setResult(data);
      }
    } catch (err) {
      setResult(null);
      setError(err.message || 'Order not found');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    syncSavedOrders();
    if (initialQuery) {
      runSearch(initialQuery);
    }
  }, [initialQuery, runSearch, syncSavedOrders]);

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
      <SeoHead
        title="My Orders & Live Tracking"
        description="View your Pure Desi order history and track your A2 Gir Cow Bilona Ghee shipment live with Shiprocket."
        path="/track-order"
      />
      <div className="container" style={{ maxWidth: '860px' }}>
        <div style={{ textAlign: 'center', marginBottom: '2.2rem' }}>
          <span className="eyebrow">Order History &amp; Shiprocket Tracking</span>
          <h1 className="section-title">My Orders &amp; Live Tracking</h1>
          <p className="section-subtitle" style={{ margin: '0 auto' }}>
            Search by Order Number (<code>PD-123456</code>), AWB Code, or your Email / Phone Number
            to view your complete order history.
          </p>
          <div style={{ marginTop: '1rem' }}>
            <Link
              to="/my-rewards"
              className="btn-outline"
              style={{ padding: '0.55rem 1.15rem', fontSize: '0.84rem' }}
            >
              <Gift size={15} /> View My ₹100 Loyalty Rewards
            </Link>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.65rem',
            padding: '0.6rem',
            borderRadius: '24px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-warm)',
            boxShadow: 'var(--shadow-soft)',
            marginBottom: '2rem',
          }}
        >
          <div style={{ position: 'relative', flex: '1 1 220px' }}>
            <Search
              size={18}
              color="#6e6659"
              style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Order #, AWB, Email, or Phone..."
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
            {loading ? 'Searching...' : 'Find / Track'}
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
              marginBottom: '1.5rem',
            }}
          >
            {error}
          </div>
        )}

        {result?.order && (
          <div
            style={{
              padding: '1.75rem',
              borderRadius: '24px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-warm)',
              boxShadow: 'var(--shadow-soft)',
              marginBottom: '2.2rem',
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
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)' }}>
                  {result.order.shadowfaxShipment?.awbNumber
                    ? 'Shadowfax AWB'
                    : 'Courier AWB'}
                </div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--gold-600)' }}>
                  {result.order.shadowfaxShipment?.awbNumber ||
                    result.order.shiprocketInfo?.awbCode ||
                    'Pending Assignment'}
                </div>
                {result.order.shadowfaxShipment?.awbNumber && (
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-500)', marginTop: '0.15rem' }}>
                    Courier: <strong>Shadowfax</strong> • Status:{' '}
                    <strong>{result.shadowfaxTracking?.statusDisplay || result.order.shadowfaxShipment.shipmentStatus}</strong>
                  </div>
                )}
              </div>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)' }}>Total Payable / Paid</div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--forest-800)' }}>
                  ₹{result.order.totalAmount}
                </div>
                {Number(result.order.discountAmount || 0) > 0 && (
                  <div style={{ fontSize: '0.74rem', color: '#1e5439', fontWeight: 700 }}>
                    Reward {result.order.couponCode}: -₹{result.order.discountAmount}
                  </div>
                )}
              </div>
            </div>

            {result.shadowfaxTracking?.promisedDeliveryDate && (
              <div
                style={{
                  marginBottom: '1rem',
                  padding: '0.65rem 1rem',
                  borderRadius: '12px',
                  background: '#e7f4ec',
                  color: '#143d29',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                }}
              >
                Estimated Delivery Date:{' '}
                {new Date(result.shadowfaxTracking.promisedDeliveryDate).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </div>
            )}

            {/* Milestones */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: '0.85rem',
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

            {/* Shadowfax Tracking Timeline */}
            {Array.isArray(result.shadowfaxTracking?.events) &&
              result.shadowfaxTracking.events.length > 0 && (
                <div
                  style={{
                    marginBottom: '1.25rem',
                    padding: '1rem 1.15rem',
                    borderRadius: '14px',
                    background: 'var(--bg-ivory)',
                    border: '1px solid var(--border-warm)',
                    display: 'grid',
                    gap: '0.65rem',
                  }}
                >
                  <div style={{ fontWeight: 700, color: 'var(--forest-800)', fontSize: '0.94rem' }}>
                    Shadowfax Live Tracking History ({result.shadowfaxTracking.awbNumber})
                  </div>
                  <div style={{ display: 'grid', gap: '0.5rem' }}>
                    {result.shadowfaxTracking.events.map((ev, idx) => (
                      <div
                        key={`${ev.eventCode}-${idx}`}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '0.4rem',
                          paddingBottom: '0.45rem',
                          borderBottom:
                            idx < result.shadowfaxTracking.events.length - 1
                              ? '1px dashed var(--border-warm)'
                              : 'none',
                          fontSize: '0.84rem',
                        }}
                      >
                        <div>
                          <strong style={{ color: 'var(--forest-800)' }}>{ev.statusLabel}</strong>
                          {ev.location && (
                            <span style={{ color: 'var(--ink-700)', marginLeft: '0.45rem' }}>
                              <MapPin size={12} style={{ display: 'inline', verticalAlign: 'middle' }} /> {ev.location}
                            </span>
                          )}
                          {ev.remarks && (
                            <div style={{ fontSize: '0.78rem', color: 'var(--ink-500)' }}>{ev.remarks}</div>
                          )}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-500)' }}>
                          {ev.eventTimestamp
                            ? new Date(ev.eventTimestamp).toLocaleString('en-IN')
                            : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {/* Ordered Items */}
            {Array.isArray(result.order.items) && result.order.items.length > 0 && (
              <div
                style={{
                  marginBottom: '1.25rem',
                  padding: '0.9rem 1.1rem',
                  borderRadius: '14px',
                  background: 'var(--bg-ivory)',
                  border: '1px solid var(--border-warm)',
                  display: 'grid',
                  gap: '0.4rem',
                  fontSize: '0.88rem',
                }}
              >
                <div style={{ fontWeight: 700, color: 'var(--forest-800)' }}>Items in this Order</div>
                {result.order.items.map((item, idx) => (
                  <div key={`${item.productId || idx}-${item.size || idx}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>
                      {item.name} ({item.size}) × {item.qty}
                    </span>
                    <strong>₹{(item.price || 0) * (item.qty || 1)}</strong>
                  </div>
                ))}
              </div>
            )}

            <div style={{ fontSize: '0.88rem', color: 'var(--ink-700)', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.8rem' }}>
              <div>
                <strong>Delivery Destination:</strong> {result.order.shippingAddress?.fullName},{' '}
                {result.order.shippingAddress?.city}, {result.order.shippingAddress?.state} -{' '}
                {result.order.shippingAddress?.pincode}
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

        {/* Customer Order History List */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '1rem' }}>
            <History size={20} color="#143d29" />
            <h2 style={{ margin: 0, fontSize: '1.5rem', color: 'var(--forest-800)' }}>
              Your Order History ({historyOrders.length})
            </h2>
          </div>

          {historyOrders.length === 0 ? (
            <div
              style={{
                padding: '2rem',
                borderRadius: '20px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-warm)',
                textAlign: 'center',
                color: 'var(--ink-700)',
                fontSize: '0.92rem',
              }}
            >
              No orders saved on this browser yet. Enter your <strong>Email</strong>,{' '}
              <strong>Phone Number</strong>, or <strong>Order Number</strong> above to view past orders.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '1rem' }}>
              {historyOrders.map((ord) => (
                <div
                  key={ord.orderNumber}
                  style={{
                    padding: '1.25rem 1.4rem',
                    borderRadius: '20px',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-warm)',
                    boxShadow: 'var(--shadow-soft)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '1rem',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '1.08rem', color: 'var(--forest-800)' }}>
                        #{ord.orderNumber}
                      </strong>
                      <span
                        style={{
                          padding: '0.18rem 0.6rem',
                          borderRadius: '999px',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          background: ord.orderStatus === 'delivered' ? '#e7f4ec' : 'var(--bg-parchment)',
                          color: 'var(--forest-800)',
                          textTransform: 'uppercase',
                        }}
                      >
                        {ord.orderStatus || 'placed'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--ink-500)', marginTop: '0.25rem' }}>
                      {ord.createdAt
                        ? new Date(ord.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : ''}{' '}
                      • {ord.items?.length || 0} item(s) • <strong>₹{ord.totalAmount}</strong>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setQuery(ord.orderNumber);
                        runSearch(ord.orderNumber);
                      }}
                      className="btn-outline"
                      style={{ padding: '0.45rem 0.9rem', fontSize: '0.82rem' }}
                    >
                      Track Order
                    </button>
                    {ord.orderStatus !== 'cancelled' && (
                      <Link
                        to={`/reviews?order=${ord.orderNumber}`}
                        className="btn-gold"
                        style={{ padding: '0.45rem 0.9rem', fontSize: '0.82rem' }}
                      >
                        <Star size={14} /> Review
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
