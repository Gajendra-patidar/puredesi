import {
  IndianRupee,
  ShoppingBag,
  Truck,
  MessageSquare,
  Mail,
  AlertTriangle,
  ArrowRight,
  Star,
  BellRing,
} from 'lucide-react';
import { cardBox, STATUS_COLORS } from './adminStyles';

export default function AdminOverview({
  stats,
  orders,
  products,
  reviews = [],
  newOrdersCount = 0,
  newReviewsCount = 0,
  newInquiriesCount = 0,
  onNavigate,
}) {
  const kpis = [
    {
      label: 'Total Revenue',
      val: `₹${Number(stats?.totalRevenue || 0).toLocaleString('en-IN')}`,
      sub: `${stats?.paidOrders || 0} Paid Orders`,
      icon: IndianRupee,
      tab: 'orders',
      badge: 0,
    },
    {
      label: 'Incoming / Total Orders',
      val: stats?.totalOrders ?? orders.length,
      sub: `${newOrdersCount} New / To Ship • ${stats?.pendingShipments ?? 0} Pending Shiprocket`,
      icon: ShoppingBag,
      tab: 'orders',
      badge: newOrdersCount,
    },
    {
      label: 'Customer Reviews',
      val: reviews.length,
      sub: `${newReviewsCount} New since last check`,
      icon: Star,
      tab: 'reviews',
      badge: newReviewsCount,
    },
    {
      label: 'Customer Inbox',
      val: newInquiriesCount,
      sub: `${stats?.inquiryCount ?? 0} Total • ${stats?.subscriberCount ?? 0} Subscribers`,
      icon: MessageSquare,
      tab: 'inbox',
      badge: newInquiriesCount,
    },
  ];

  const hasNewActivity = newOrdersCount > 0 || newReviewsCount > 0 || newInquiriesCount > 0;

  const lowStockItems = [];
  for (const p of products) {
    for (const v of p.variants || []) {
      if (Number(v.stock ?? 50) <= 15) {
        lowStockItems.push({ product: p.name, size: v.size, stock: v.stock ?? 0 });
      }
    }
  }

  return (
    <div style={{ display: 'grid', gap: '1.5rem' }}>
      {/* New Activity Badges */}
      {hasNewActivity && (
        <div
          style={{
            ...cardBox,
            background: 'linear-gradient(135deg, #143d29 0%, #0e2c1d 100%)',
            color: '#fbf7ee',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.85rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontWeight: 700, fontSize: '0.95rem' }}>
            <BellRing size={18} color="#e5a93b" />
            <span>New Activity on Your Store</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
            {newOrdersCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.42rem 0.85rem',
                  borderRadius: '999px',
                  border: 'none',
                  background: '#e5a93b',
                  color: '#0e2c1d',
                  fontWeight: 800,
                  fontSize: '0.8rem',
                }}
              >
                {newOrdersCount} New {newOrdersCount === 1 ? 'Order' : 'Orders'}
              </button>
            )}
            {newReviewsCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('reviews')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.42rem 0.85rem',
                  borderRadius: '999px',
                  border: '1px solid #f6dfad',
                  background: 'rgba(246, 223, 173, 0.16)',
                  color: '#f6dfad',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                }}
              >
                {newReviewsCount} New {newReviewsCount === 1 ? 'Review' : 'Reviews'}
              </button>
            )}
            {newInquiriesCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('inbox')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.42rem 0.85rem',
                  borderRadius: '999px',
                  border: '1px solid #ffd5d5',
                  background: 'rgba(255, 213, 213, 0.16)',
                  color: '#ffd5d5',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                }}
              >
                {newInquiriesCount} New {newInquiriesCount === 1 ? 'Contact' : 'Contacts'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* KPI Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '1rem',
        }}
      >
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <button
              key={k.label}
              type="button"
              onClick={() => onNavigate(k.tab)}
              style={{
                ...cardBox,
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.45rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-500)' }}>
                  {k.label}
                </span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  {k.badge > 0 && (
                    <span
                      style={{
                        padding: '0.12rem 0.5rem',
                        borderRadius: '999px',
                        background: '#e5a93b',
                        color: '#0e2c1d',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                      }}
                    >
                      {k.badge} NEW
                    </span>
                  )}
                  <Icon size={18} color="#b07314" />
                </div>
              </div>
              <div
                className="font-serif"
                style={{ fontSize: '1.95rem', fontWeight: 700, color: 'var(--forest-800)' }}
              >
                {k.val}
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--ink-500)' }}>{k.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Recent Orders + Low Stock */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '1.25rem',
        }}
      >
        <div style={cardBox}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1rem',
            }}
          >
            <h3 style={{ margin: 0, color: 'var(--forest-800)', fontSize: '1.25rem' }}>
              Recent Orders
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--gold-600)',
                fontWeight: 700,
                fontSize: '0.82rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
              }}
            >
              Manage All <ArrowRight size={14} />
            </button>
          </div>

          {orders.length === 0 ? (
            <p style={{ color: 'var(--ink-500)', fontSize: '0.88rem', margin: 0 }}>
              No orders placed yet.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '0.65rem' }}>
              {orders.slice(0, 5).map((o) => {
                const st = STATUS_COLORS[o.orderStatus] || STATUS_COLORS.placed;
                return (
                  <div
                    key={o._id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.75rem',
                      padding: '0.7rem 0.85rem',
                      borderRadius: '12px',
                      background: 'var(--bg-ivory)',
                      border: '1px solid var(--border-warm)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--forest-800)' }}>
                        #{o.orderNumber} • {o.shippingAddress?.fullName}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--ink-500)' }}>
                        {o.items?.length || 0} item(s) • {o.paymentMethod?.toUpperCase()}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 700, color: 'var(--forest-800)' }}>
                        ₹{o.totalAmount}
                      </div>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '0.15rem 0.55rem',
                          borderRadius: '999px',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          background: st.bg,
                          color: st.text,
                        }}
                      >
                        {o.orderStatus}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div style={cardBox}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1rem',
            }}
          >
            <h3 style={{ margin: 0, color: 'var(--forest-800)', fontSize: '1.25rem' }}>
              Inventory & Quick Actions
            </h3>
            <Truck size={18} color="#143d29" />
          </div>

          {lowStockItems.length > 0 ? (
            <div style={{ display: 'grid', gap: '0.55rem', marginBottom: '1.1rem' }}>
              {lowStockItems.slice(0, 5).map((item, idx) => (
                <div
                  key={`${item.product}-${item.size}-${idx}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.6rem 0.85rem',
                    borderRadius: '10px',
                    background: '#fff3cd',
                    color: '#856404',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <AlertTriangle size={14} /> {item.product} ({item.size})
                  </span>
                  <span>{item.stock} left</span>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ fontSize: '0.86rem', color: '#1e5439', fontWeight: 600, marginTop: 0 }}>
              All product variants are well-stocked (above 15 units).
            </p>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="btn-outline"
              style={{ padding: '0.6rem 0.9rem', fontSize: '0.82rem' }}
            >
              Manage Products
            </button>
            <button
              type="button"
              onClick={() => onNavigate('cms')}
              className="btn-primary"
              style={{ padding: '0.6rem 0.9rem', fontSize: '0.82rem' }}
            >
              Edit Website CMS
            </button>
            <button
              type="button"
              onClick={() => onNavigate('recipes')}
              className="btn-outline"
              style={{ padding: '0.6rem 0.9rem', fontSize: '0.82rem' }}
            >
              Manage Recipes
            </button>
            <button
              type="button"
              onClick={() => onNavigate('loyalty')}
              className="btn-gold"
              style={{ padding: '0.6rem 0.9rem', fontSize: '0.82rem' }}
            >
              Loyalty Rewards &amp; Cards
            </button>
            <button
              type="button"
              onClick={() => onNavigate('inbox')}
              className="btn-outline"
              style={{ padding: '0.6rem 0.9rem', fontSize: '0.82rem' }}
            >
              <Mail size={14} /> Subscribers & Inbox
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
