import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  MessageSquare,
  Truck,
  Plus,
  Trash2,
  LogOut,
  Lock,
} from 'lucide-react';
import { api, getAdminToken, setAdminToken } from '../api/client';

export default function AdminPage() {
  const [token, setToken] = useState(getAdminToken());
  const [email, setEmail] = useState('admin@puredesi.in');
  const [password, setPassword] = useState('PureDesi@2026');
  const [authError, setAuthError] = useState('');
  const [tab, setTab] = useState('orders');

  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(false);

  // New Product form
  const [newProduct, setNewProduct] = useState({
    name: '',
    hindiTag: '',
    category: 'A2 Cow Ghee',
    badge: 'New Batch',
    shortDesc: '',
    description: '',
    image: '/images/a2-gir-ghee.jpg',
    size: '500 ml',
    price: 1190,
    mrp: 1350,
  });

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [s, o, p, i] = await Promise.all([
        api.getAdminStats(),
        api.getAllOrders(),
        api.getProducts(true),
        api.getAllInquiries(),
      ]);
      setStats(s);
      setOrders(o);
      setProducts(p);
      setInquiries(i);
    } catch (err) {
      if (err.message.includes('401') || err.message.includes('token')) {
        setAdminToken('');
        setToken('');
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await api.loginAdmin({ email, password });
      setAdminToken(res.token);
      setToken(res.token);
    } catch (err) {
      setAuthError(
        err.message.includes('Failed to fetch')
          ? 'Backend API not running at http://localhost:5000. Start server with: cd server && npm run dev'
          : err.message
      );
    }
  };

  const handleLogout = () => {
    setAdminToken('');
    setToken('');
  };

  const handlePushShiprocket = async (orderId) => {
    await api.pushOrderToShiprocket(orderId);
    loadDashboard();
  };

  const handleStatusChange = async (orderId, orderStatus) => {
    await api.updateOrderStatus(orderId, { orderStatus });
    loadDashboard();
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    await api.createProduct({
      name: newProduct.name,
      hindiTag: newProduct.hindiTag,
      category: newProduct.category,
      badge: newProduct.badge,
      shortDesc: newProduct.shortDesc,
      description: newProduct.description || newProduct.shortDesc,
      image: newProduct.image,
      variants: [
        {
          size: newProduct.size,
          price: Number(newProduct.price),
          mrp: Number(newProduct.mrp),
          stock: 50,
        },
      ],
      highlights: ['100% Pure Bilona Craft', 'Lab Tested Purity', 'Glass Jar Packed'],
    });
    setNewProduct({
      name: '',
      hindiTag: '',
      category: 'A2 Cow Ghee',
      badge: 'New Batch',
      shortDesc: '',
      description: '',
      image: '/images/a2-gir-ghee.jpg',
      size: '500 ml',
      price: 1190,
      mrp: 1350,
    });
    loadDashboard();
  };

  const handleDeleteProduct = async (id) => {
    await api.deleteProduct(id);
    loadDashboard();
  };

  const handleInquiryStatus = async (id, status) => {
    await api.updateInquiryStatus(id, status);
    loadDashboard();
  };

  if (!token) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="section-pad"
        style={{ paddingTop: '3.5rem' }}
      >
        <div className="container" style={{ maxWidth: '440px' }}>
          <div
            style={{
              padding: '2.2rem',
              borderRadius: '24px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-warm)',
              boxShadow: 'var(--shadow-soft)',
            }}
          >
            <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
              <Lock size={34} color="#143d29" style={{ margin: '0 auto 0.6rem' }} />
              <h1 style={{ margin: 0, fontSize: '2rem', color: 'var(--forest-800)' }}>
                Pure देसी Admin Panel
              </h1>
              <p style={{ fontSize: '0.86rem', color: 'var(--ink-500)', margin: '0.4rem 0 0' }}>
                Manage Dairy Products, Razorpay Orders & Shiprocket Dispatch
              </p>
            </div>

            <form onSubmit={handleLogin} style={{ display: 'grid', gap: '0.9rem' }}>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Admin Email"
                style={inputStyle}
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                style={inputStyle}
              />
              {authError && (
                <div style={{ color: '#9c2b2b', fontSize: '0.83rem', fontWeight: 600 }}>
                  {authError}
                </div>
              )}
              <button type="submit" className="btn-primary" style={{ width: '100%' }}>
                Sign In to Admin Dashboard
              </button>
            </form>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="section-pad"
      style={{ paddingTop: '2.5rem' }}
    >
      <div className="container">
        {/* Header */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            marginBottom: '2rem',
          }}
        >
          <div>
            <span className="eyebrow">MERN Control Center</span>
            <h1 className="section-title" style={{ margin: '0.3rem 0 0' }}>
              Pure देसी Admin Panel
            </h1>
          </div>
          <button type="button" onClick={handleLogout} className="btn-outline">
            <LogOut size={16} /> Logout
          </button>
        </div>

        {/* Analytics Cards */}
        {stats && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '1rem',
              marginBottom: '2rem',
            }}
          >
            {[
              { label: 'Total Revenue', val: `₹${stats.totalRevenue}` },
              { label: 'Total Orders', val: stats.totalOrders },
              { label: 'Active Products', val: stats.productCount },
              { label: 'Pending Shiprocket', val: stats.pendingShipments },
            ].map((card) => (
              <div
                key={card.label}
                style={{
                  padding: '1.2rem',
                  borderRadius: '18px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-500)', fontWeight: 600 }}>
                  {card.label}
                </div>
                <div
                  className="font-serif"
                  style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--forest-800)' }}
                >
                  {card.val}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '1.5rem' }}>
          {[
            { id: 'orders', label: `Orders & Shiprocket (${orders.length})`, icon: ShoppingBag },
            { id: 'products', label: `Dairy Products (${products.length})`, icon: Package },
            { id: 'inquiries', label: `Inquiries (${inquiries.length})`, icon: MessageSquare },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.6rem 1.15rem',
                  borderRadius: '999px',
                  border: active ? '1.5px solid var(--forest-800)' : '1px solid var(--border-warm)',
                  background: active ? 'var(--forest-800)' : 'var(--bg-card)',
                  color: active ? '#fffdf8' : 'var(--ink-700)',
                  fontWeight: 600,
                  fontSize: '0.88rem',
                }}
              >
                <Icon size={16} />
                {t.label}
              </button>
            );
          })}
        </div>

        {loading && <p style={{ color: 'var(--ink-500)' }}>Refreshing live MongoDB data...</p>}

        {/* ORDERS TAB */}
        {tab === 'orders' && (
          <div style={{ display: 'grid', gap: '1rem' }}>
            {orders.length === 0 ? (
              <div style={cardBox}>No orders placed yet.</div>
            ) : (
              orders.map((order) => (
                <div key={order._id} style={cardBox}>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      gap: '1rem',
                      marginBottom: '0.8rem',
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: '1.1rem', color: 'var(--forest-800)' }}>
                        #{order.orderNumber}
                      </strong>{' '}
                      • {order.shippingAddress.fullName} ({order.shippingAddress.phone})
                      <div style={{ fontSize: '0.82rem', color: 'var(--ink-500)' }}>
                        {order.shippingAddress.city}, {order.shippingAddress.state} -{' '}
                        {order.shippingAddress.pincode}
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--forest-800)' }}>
                        ₹{order.totalAmount}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--gold-600)', fontWeight: 600 }}>
                        {order.paymentMethod.toUpperCase()} • {order.paymentStatus.toUpperCase()}
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.8rem',
                      paddingTop: '0.8rem',
                      borderTop: '1px solid var(--border-warm)',
                    }}
                  >
                    <div style={{ fontSize: '0.84rem' }}>
                      <strong>Shiprocket:</strong>{' '}
                      {order.shiprocketInfo?.synced ? (
                        <span style={{ color: '#1e5439', fontWeight: 600 }}>
                          AWB {order.shiprocketInfo.awbCode || order.shiprocketInfo.shipmentId} (
                          {order.shiprocketInfo.courierName})
                        </span>
                      ) : (
                        <span style={{ color: '#9c4a2b' }}>Not Dispatched</span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                      <select
                        value={order.orderStatus}
                        onChange={(e) => handleStatusChange(order._id, e.target.value)}
                        style={{
                          padding: '0.42rem 0.8rem',
                          borderRadius: '999px',
                          border: '1px solid var(--border-warm)',
                          fontSize: '0.82rem',
                        }}
                      >
                        <option value="placed">placed</option>
                        <option value="packed">packed</option>
                        <option value="shipped">shipped</option>
                        <option value="in_transit">in_transit</option>
                        <option value="delivered">delivered</option>
                      </select>

                      {!order.shiprocketInfo?.synced && (
                        <button
                          type="button"
                          onClick={() => handlePushShiprocket(order._id)}
                          className="btn-gold"
                          style={{ padding: '0.45rem 0.9rem', fontSize: '0.8rem' }}
                        >
                          <Truck size={14} /> Push to Shiprocket
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* PRODUCTS TAB */}
        {tab === 'products' && (
          <div style={{ display: 'grid', gap: '2rem' }}>
            <form onSubmit={handleCreateProduct} style={cardBox}>
              <h3 style={{ margin: '0 0 1rem', color: 'var(--forest-800)' }}>
                Add New Dairy Product
              </h3>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '0.8rem',
                  marginBottom: '0.9rem',
                }}
              >
                <input
                  required
                  placeholder="Product Name *"
                  value={newProduct.name}
                  onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                  style={inputStyle}
                />
                <input
                  placeholder="Hindi Tag"
                  value={newProduct.hindiTag}
                  onChange={(e) => setNewProduct({ ...newProduct, hindiTag: e.target.value })}
                  style={inputStyle}
                />
                <select
                  value={newProduct.category}
                  onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                  style={inputStyle}
                >
                  <option>A2 Cow Ghee</option>
                  <option>Buffalo Ghee</option>
                  <option>Spiced Ghee</option>
                  <option>Makhan & Paneer</option>
                  <option>Combos</option>
                </select>
                <input
                  placeholder="Pack Size (e.g. 500 ml)"
                  value={newProduct.size}
                  onChange={(e) => setNewProduct({ ...newProduct, size: e.target.value })}
                  style={inputStyle}
                />
                <input
                  type="number"
                  placeholder="Price (₹)"
                  value={newProduct.price}
                  onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
                  style={inputStyle}
                />
                <input
                  type="number"
                  placeholder="MRP (₹)"
                  value={newProduct.mrp}
                  onChange={(e) => setNewProduct({ ...newProduct, mrp: e.target.value })}
                  style={inputStyle}
                />
              </div>
              <input
                required
                placeholder="Short Description *"
                value={newProduct.shortDesc}
                onChange={(e) => setNewProduct({ ...newProduct, shortDesc: e.target.value })}
                style={{ ...inputStyle, marginBottom: '0.9rem' }}
              />
              <button type="submit" className="btn-primary">
                <Plus size={16} /> Create Product
              </button>
            </form>

            <div style={{ display: 'grid', gap: '0.85rem' }}>
              {products.map((p) => (
                <div
                  key={p._id}
                  style={{
                    ...cardBox,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                    <img
                      src={p.image}
                      alt={p.name}
                      style={{ width: '56px', height: '56px', borderRadius: '10px', objectFit: 'cover' }}
                    />
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--forest-800)' }}>{p.name}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)' }}>
                        {p.category} • Starting ₹{p.variants?.[0]?.price}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteProduct(p._id)}
                    style={{
                      background: '#fdecec',
                      border: 'none',
                      color: '#9c2b2b',
                      borderRadius: '10px',
                      padding: '0.5rem 0.7rem',
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* INQUIRIES TAB */}
        {tab === 'inquiries' && (
          <div style={{ display: 'grid', gap: '1rem' }}>
            {inquiries.length === 0 ? (
              <div style={cardBox}>No customer inquiries yet.</div>
            ) : (
              inquiries.map((inq) => (
                <div key={inq._id} style={cardBox}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                    <strong style={{ color: 'var(--forest-800)' }}>
                      {inq.name} ({inq.email})
                    </strong>
                    <select
                      value={inq.status}
                      onChange={(e) => handleInquiryStatus(inq._id, e.target.value)}
                      style={{ padding: '0.3rem 0.6rem', borderRadius: '999px', fontSize: '0.78rem' }}
                    >
                      <option value="new">new</option>
                      <option value="reviewed">reviewed</option>
                      <option value="resolved">resolved</option>
                    </select>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--gold-600)', fontWeight: 600 }}>
                    {inq.topic}
                  </div>
                  <p style={{ margin: '0.4rem 0 0', fontSize: '0.9rem', color: 'var(--ink-700)' }}>
                    {inq.message}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}

const inputStyle = {
  width: '100%',
  padding: '0.7rem 0.95rem',
  borderRadius: '12px',
  border: '1px solid var(--border-warm)',
  background: 'var(--bg-ivory)',
  fontSize: '0.9rem',
  outline: 'none',
};

const cardBox = {
  padding: '1.25rem',
  borderRadius: '18px',
  background: 'var(--bg-card)',
  border: '1px solid var(--border-warm)',
};
