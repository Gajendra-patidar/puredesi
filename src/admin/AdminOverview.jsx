import {
  IndianRupee,
  ShoppingBag,
  Package,
  Truck,
  MessageSquare,
  Mail,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import { cardBox, STATUS_COLORS } from './adminStyles';

export default function AdminOverview({ stats, orders, products, onNavigate }) {
  const kpis = [
    {
      label: 'Total Revenue',
      val: `₹${Number(stats?.totalRevenue || 0).toLocaleString('en-IN')}`,
      sub: `${stats?.paidOrders || 0} Paid • ${stats?.codOrders || 0} COD`,
      icon: IndianRupee,
      tab: 'orders',
    },
    {
      label: 'Total Orders',
      val: stats?.totalOrders ?? orders.length,
      sub: `${stats?.pendingShipments ?? 0} Pending Shiprocket`,
      icon: ShoppingBag,
      tab: 'orders',
    },
    {
      label: 'Active Products',
      val: `${stats?.activeProductCount ?? products.filter((p) => p.isActive !== false).length} / ${stats?.productCount ?? products.length}`,
      sub: `${stats?.recipeCount ?? 0} Active Recipes`,
      icon: Package,
      tab: 'products',
    },
    {
      label: 'Customer Inbox',
      val: stats?.newInquiryCount ?? 0,
      sub: `${stats?.inquiryCount ?? 0} Total • ${stats?.subscriberCount ?? 0} Subscribers`,
      icon: MessageSquare,
      tab: 'inbox',
    },
  ];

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
                <Icon size={18} color="#b07314" />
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
