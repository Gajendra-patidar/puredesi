import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Gift,
  Copy,
  Check,
  ShoppingBag,
  ShieldCheck,
  Clock,
  CheckCircle2,
  Mail,
  Package,
  LogOut,
  Sparkles,
  QrCode,
} from 'lucide-react';
import { api, getCustomerToken, setCustomerToken } from '../api/client';
import { useCart } from '../context/CartContext';
import SeoHead from '../components/SeoHead';

const TAB_FILTERS = [
  { id: 'active', label: 'Active Rewards' },
  { id: 'redeemed', label: 'Redeemed' },
  { id: 'expired', label: 'Expired & Inactive' },
];

export default function MyRewardsPage() {
  const navigate = useNavigate();
  const { items } = useCart();

  const [token, setToken] = useState(getCustomerToken);
  const [customer, setCustomer] = useState(null);
  const [rewardsData, setRewardsData] = useState({
    activeRewards: [],
    redeemedRewards: [],
    expiredRewards: [],
    rewards: [],
  });
  const [loading, setLoading] = useState(Boolean(getCustomerToken()));
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('active');
  const [copiedCode, setCopiedCode] = useState('');

  // Guest identity verification state
  const [authMode, setAuthMode] = useState('order'); // 'order' | 'otp'
  const [orderNumber, setOrderNumber] = useState('');
  const [contact, setContact] = useState('');
  const [otpEmail, setOtpEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState('');

  const [savedOrderHints] = useState(() => {
    try {
      const raw = localStorage.getItem('puredesi_my_orders');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
    } catch {
      return [];
    }
  });

  const loadMyRewards = useCallback(async () => {
    if (!getCustomerToken()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await api.getMyRewards();
      setCustomer(data.customer || null);
      setRewardsData({
        activeRewards: data.activeRewards || [],
        redeemedRewards: data.redeemedRewards || [],
        expiredRewards: data.expiredRewards || [],
        rewards: data.rewards || [],
      });
    } catch (err) {
      if (err?.status === 401) {
        setCustomerToken('');
        setToken('');
        setCustomer(null);
      } else {
        setError(err.message || 'Unable to load rewards.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      loadMyRewards();
    }
  }, [token, loadMyRewards]);

  const handleVerifyOrder = async (e) => {
    e.preventDefault();
    setAuthBusy(true);
    setError('');
    setAuthMessage('');
    try {
      const res = await api.verifyCustomerOrder({
        orderNumber: orderNumber.trim(),
        contact: contact.trim(),
      });
      setCustomerToken(res.token);
      setToken(res.token);
      setCustomer(res.customer);
    } catch (err) {
      setError(err.message || 'Verification failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setAuthBusy(true);
    setError('');
    setAuthMessage('');
    try {
      const res = await api.requestCustomerOtp(otpEmail.trim());
      setOtpSent(true);
      setAuthMessage(res.message || 'Verification code sent to your email.');
    } catch (err) {
      setError(err.message || 'Failed to send verification code.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setAuthBusy(true);
    setError('');
    try {
      const res = await api.verifyCustomerOtp({
        email: otpEmail.trim(),
        otp: otpCode.trim(),
      });
      setCustomerToken(res.token);
      setToken(res.token);
      setCustomer(res.customer);
    } catch (err) {
      setError(err.message || 'Invalid verification code.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = () => {
    setCustomerToken('');
    setToken('');
    setCustomer(null);
    setRewardsData({ activeRewards: [], redeemedRewards: [], expiredRewards: [], rewards: [] });
  };

  const handleCopy = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode((prev) => (prev === code ? '' : prev)), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleShopWithCode = (code) => {
    try {
      sessionStorage.setItem('puredesi_active_coupon', code);
    } catch {
      // Ignore storage error
    }
    if (items.length > 0) {
      navigate(`/checkout?coupon=${encodeURIComponent(code)}`);
    } else {
      navigate(`/shop?coupon=${encodeURIComponent(code)}`);
    }
  };

  const currentList =
    activeTab === 'active'
      ? rewardsData.activeRewards
      : activeTab === 'redeemed'
      ? rewardsData.redeemedRewards
      : rewardsData.expiredRewards;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="section-pad"
      style={{ paddingTop: '2.75rem' }}
    >
      <SeoHead
        title="My Loyalty Rewards"
        description="View your Pure Desi ₹100 repeat purchase coupons, QR codes, expiry dates, and redemption history."
        path="/my-rewards"
      />

      <div className="container" style={{ maxWidth: '940px' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <span className="eyebrow">
            <Gift size={14} /> Customer Loyalty Wallet
          </span>
          <h1 className="section-title">My Pure देसी Rewards</h1>
          <p className="section-subtitle" style={{ margin: '0 auto' }}>
            Access your ₹100 repeat purchase coupons unlocked after your first delivered Pure Desi order.
          </p>
        </div>

        {!token ? (
          <div
            style={{
              maxWidth: '580px',
              margin: '0 auto',
              padding: '2rem',
              borderRadius: '24px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-warm)',
              boxShadow: 'var(--shadow-soft)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.6rem' }}>
              <ShieldCheck size={20} color="#143d29" />
              <h2 style={{ margin: 0, fontSize: '1.45rem', color: 'var(--forest-800)' }}>
                Verify Your Customer Identity
              </h2>
            </div>
            <p style={{ fontSize: '0.88rem', color: 'var(--ink-700)', marginTop: 0, marginBottom: '1.25rem' }}>
              To protect your privacy and reward codes, please verify using your order number &amp; contact
              details or request a one-time email verification code.
            </p>

            {/* Mode Switcher */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginBottom: '1.25rem' }}>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('order');
                  setError('');
                }}
                style={{
                  padding: '0.65rem 0.9rem',
                  borderRadius: '12px',
                  border: authMode === 'order' ? '2px solid var(--forest-800)' : '1px solid var(--border-warm)',
                  background: authMode === 'order' ? 'var(--bg-parchment)' : 'var(--bg-ivory)',
                  color: 'var(--forest-800)',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                }}
              >
                <Package size={15} /> Order # + Contact
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('otp');
                  setError('');
                }}
                style={{
                  padding: '0.65rem 0.9rem',
                  borderRadius: '12px',
                  border: authMode === 'otp' ? '2px solid var(--forest-800)' : '1px solid var(--border-warm)',
                  background: authMode === 'otp' ? 'var(--bg-parchment)' : 'var(--bg-ivory)',
                  color: 'var(--forest-800)',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                }}
              >
                <Mail size={15} /> Email OTP
              </button>
            </div>

            {error && (
              <div
                style={{
                  padding: '0.75rem 1rem',
                  borderRadius: '12px',
                  background: '#fdecec',
                  color: '#9c2b2b',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  marginBottom: '1rem',
                }}
              >
                {error}
              </div>
            )}

            {authMessage && (
              <div
                style={{
                  padding: '0.75rem 1rem',
                  borderRadius: '12px',
                  background: '#e7f4ec',
                  color: '#143d29',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  marginBottom: '1rem',
                }}
              >
                {authMessage}
              </div>
            )}

            {authMode === 'order' ? (
              <form onSubmit={handleVerifyOrder} style={{ display: 'grid', gap: '0.9rem' }}>
                {savedOrderHints.length > 0 && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-500)' }}>
                    Recent orders on this browser:{' '}
                    {savedOrderHints.map((o) => (
                      <button
                        key={o.orderNumber}
                        type="button"
                        onClick={() => setOrderNumber(o.orderNumber)}
                        style={{
                          marginRight: '0.4rem',
                          marginTop: '0.25rem',
                          padding: '0.2rem 0.55rem',
                          borderRadius: '999px',
                          border: '1px solid var(--border-warm)',
                          background: 'var(--bg-parchment)',
                          color: 'var(--forest-800)',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                        }}
                      >
                        {o.orderNumber}
                      </button>
                    ))}
                  </div>
                )}

                <input
                  required
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="Order Number (e.g. PD-123456) *"
                  style={inputStyle}
                />
                <input
                  required
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="Registered Email or 10-digit Mobile *"
                  style={inputStyle}
                />
                <button type="submit" disabled={authBusy} className="btn-primary">
                  {authBusy ? 'Verifying...' : 'Unlock My Rewards'}
                </button>
              </form>
            ) : (
              <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} style={{ display: 'grid', gap: '0.9rem' }}>
                <input
                  required
                  type="email"
                  value={otpEmail}
                  onChange={(e) => setOtpEmail(e.target.value)}
                  placeholder="Your Order Email Address *"
                  disabled={otpSent}
                  style={inputStyle}
                />
                {otpSent && (
                  <input
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="Enter 6-digit OTP *"
                    style={inputStyle}
                  />
                )}
                <div style={{ display: 'flex', gap: '0.6rem' }}>
                  <button type="submit" disabled={authBusy} className="btn-primary" style={{ flex: 1 }}>
                    {authBusy
                      ? 'Please wait...'
                      : otpSent
                      ? 'Verify & View Rewards'
                      : 'Send Verification Code'}
                  </button>
                  {otpSent && (
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtpCode('');
                        setAuthMessage('');
                      }}
                      className="btn-outline"
                    >
                      Change Email
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        ) : loading ? (
          <div
            style={{
              padding: '3rem',
              borderRadius: '22px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-warm)',
              textAlign: 'center',
              color: 'var(--forest-800)',
              fontWeight: 600,
            }}
          >
            Loading your verified rewards...
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '1.5rem' }}>
            {/* Verified Customer Header Bar */}
            <div
              style={{
                padding: '1.15rem 1.4rem',
                borderRadius: '20px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-warm)',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem',
              }}
            >
              <div>
                <div style={{ fontSize: '0.76rem', color: 'var(--gold-600)', fontWeight: 700, textTransform: 'uppercase' }}>
                  Verified Customer Wallet
                </div>
                <div style={{ fontSize: '1.12rem', fontWeight: 700, color: 'var(--forest-800)' }}>
                  {customer?.name || 'Pure Desi Patron'}
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--ink-500)' }}>
                  {[customer?.email, customer?.phone].filter(Boolean).join(' • ')}
                </div>
              </div>

              <button type="button" onClick={handleSignOut} className="btn-outline" style={{ padding: '0.5rem 1rem', fontSize: '0.82rem' }}>
                <LogOut size={15} /> Switch Account
              </button>
            </div>

            {error && (
              <div
                style={{
                  padding: '0.85rem 1rem',
                  borderRadius: '14px',
                  background: '#fdecec',
                  color: '#9c2b2b',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                }}
              >
                {error}
              </div>
            )}

            {/* Tabs */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
              {TAB_FILTERS.map((tab) => {
                const count =
                  tab.id === 'active'
                    ? rewardsData.activeRewards.length
                    : tab.id === 'redeemed'
                    ? rewardsData.redeemedRewards.length
                    : rewardsData.expiredRewards.length;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    style={{
                      padding: '0.58rem 1.15rem',
                      borderRadius: '999px',
                      border: active ? 'none' : '1px solid var(--border-warm)',
                      background: active ? 'var(--forest-800)' : 'var(--bg-card)',
                      color: active ? '#fbf7ee' : 'var(--forest-800)',
                      fontWeight: 700,
                      fontSize: '0.86rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                    }}
                  >
                    <span>{tab.label}</span>
                    <span
                      style={{
                        padding: '0.1rem 0.5rem',
                        borderRadius: '999px',
                        fontSize: '0.74rem',
                        background: active ? 'rgba(246, 223, 173, 0.25)' : 'var(--bg-parchment)',
                      }}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Rewards List */}
            {currentList.length === 0 ? (
              <div
                style={{
                  padding: '2.5rem',
                  borderRadius: '22px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-warm)',
                  textAlign: 'center',
                }}
              >
                <Sparkles size={36} color="#c88a1e" style={{ margin: '0 auto 0.75rem' }} />
                <h3 style={{ margin: '0 0 0.4rem', color: 'var(--forest-800)' }}>
                  No {activeTab} rewards yet
                </h3>
                <p style={{ color: 'var(--ink-700)', maxWidth: '460px', margin: '0 auto 1.25rem', fontSize: '0.9rem' }}>
                  {activeTab === 'active'
                    ? 'Your ₹100 repeat purchase reward coupon is automatically issued once your first eligible Pure Desi order is delivered.'
                    : `You don't have any ${activeTab} rewards under this account.`}
                </p>
                <Link to="/shop" className="btn-primary">
                  <ShoppingBag size={16} /> Shop Pure देसी Ghee
                </Link>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '1.15rem' }}>
                {currentList.map((rw) => (
                  <div
                    key={rw.rewardUid}
                    style={{
                      padding: '1.5rem',
                      borderRadius: '22px',
                      background: 'var(--bg-card)',
                      border: '1.5px solid var(--border-warm)',
                      boxShadow: 'var(--shadow-soft)',
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
                      gap: '1.25rem',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap', marginBottom: '0.6rem' }}>
                        <span
                          style={{
                            padding: '0.24rem 0.7rem',
                            borderRadius: '999px',
                            background: '#143d29',
                            color: '#f6dfad',
                            fontWeight: 800,
                            fontSize: '0.82rem',
                          }}
                        >
                          ₹{rw.discountAmount} OFF
                        </span>
                        <span
                          style={{
                            padding: '0.22rem 0.65rem',
                            borderRadius: '999px',
                            background: rw.status === 'active' ? '#e7f4ec' : rw.status === 'redeemed' ? '#e8eef5' : '#fdecec',
                            color: rw.status === 'active' ? '#143d29' : rw.status === 'redeemed' ? '#1e4b7a' : '#9c2b2b',
                            fontWeight: 700,
                            fontSize: '0.74rem',
                            textTransform: 'uppercase',
                          }}
                        >
                          {rw.status}
                        </span>
                        {rw.status === 'active' && (
                          <span style={{ fontSize: '0.78rem', color: 'var(--ink-500)', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                            <Clock size={13} /> {rw.daysRemaining}d left
                          </span>
                        )}
                      </div>

                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.65rem',
                          padding: '0.55rem 0.9rem',
                          borderRadius: '12px',
                          background: 'var(--bg-parchment)',
                          border: '1.5px dashed #c88a1e',
                          marginBottom: '0.85rem',
                        }}
                      >
                        <strong style={{ fontSize: '1.25rem', letterSpacing: '0.09em', color: 'var(--forest-800)' }}>
                          {rw.couponCode}
                        </strong>
                        <button
                          type="button"
                          onClick={() => handleCopy(rw.couponCode)}
                          style={{
                            border: 'none',
                            background: '#fffdf8',
                            borderRadius: '8px',
                            padding: '0.35rem 0.65rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            color: 'var(--forest-800)',
                          }}
                        >
                          {copiedCode === rw.couponCode ? <Check size={13} /> : <Copy size={13} />}
                          {copiedCode === rw.couponCode ? 'Copied' : 'Copy'}
                        </button>
                      </div>

                      <div style={{ display: 'grid', gap: '0.3rem', fontSize: '0.84rem', color: 'var(--ink-700)' }}>
                        <div>
                          <strong>Minimum Order Value:</strong> ₹{rw.minOrderAmount}
                        </div>
                        <div>
                          <strong>Issued:</strong>{' '}
                          {rw.issuedAt ? new Date(rw.issuedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                          {' • '}
                          <strong>Expires:</strong>{' '}
                          {rw.expiresAt ? new Date(rw.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                        </div>
                        <div>
                          <strong>Earned From Order:</strong> #{rw.originalOrderNumber}
                        </div>
                        {rw.redeemedOrderNumber && (
                          <div style={{ color: '#1e4b7a' }}>
                            <strong>Redeemed On Order:</strong> #{rw.redeemedOrderNumber}{' '}
                            {rw.redeemedAt
                              ? `(${new Date(rw.redeemedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })})`
                              : ''}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right QR & Action */}
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.7rem' }}>
                      <Link
                        to={`/reward/${rw.couponCode}`}
                        style={{
                          padding: '0.6rem',
                          borderRadius: '14px',
                          background: '#ffffff',
                          border: '1px solid var(--border-warm)',
                          display: 'inline-block',
                        }}
                        title="Open QR Reward Card"
                      >
                        <img
                          src={api.getRewardQrUrl(rw.couponCode)}
                          alt={`QR for ${rw.couponCode}`}
                          style={{ width: '112px', height: '112px' }}
                        />
                      </Link>
                      <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                        {rw.isRedeemable && (
                          <button
                            type="button"
                            onClick={() => handleShopWithCode(rw.couponCode)}
                            className="btn-primary"
                            style={{ padding: '0.55rem 1.05rem', fontSize: '0.82rem' }}
                          >
                            <ShoppingBag size={14} /> {items.length > 0 ? 'Apply at Checkout' : 'Shop Now'}
                          </button>
                        )}
                        <Link
                          to={`/reward/${rw.couponCode}`}
                          className="btn-outline"
                          style={{ padding: '0.52rem 0.9rem', fontSize: '0.8rem' }}
                        >
                          <QrCode size={14} /> Card View
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Usage Instructions */}
            <div
              style={{
                padding: '1.25rem 1.4rem',
                borderRadius: '18px',
                background: 'var(--bg-parchment)',
                border: '1px solid var(--border-warm)',
                display: 'grid',
                gap: '0.45rem',
                fontSize: '0.86rem',
                color: 'var(--ink-700)',
              }}
            >
              <strong style={{ color: 'var(--forest-800)', fontSize: '0.94rem' }}>
                Reward Usage Guidelines
              </strong>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <CheckCircle2 size={15} color="#143d29" /> One-time use per coupon on your next eligible Pure Desi order.
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <CheckCircle2 size={15} color="#143d29" /> Use the same email or 10-digit mobile number at checkout to validate ownership.
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <CheckCircle2 size={15} color="#143d29" /> Shipping charges are calculated cleanly on your order and unaffected by reward discounts.
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

const inputStyle = {
  width: '100%',
  padding: '0.75rem 1rem',
  borderRadius: '12px',
  border: '1px solid var(--border-warm)',
  background: 'var(--bg-ivory)',
  fontSize: '0.92rem',
  outline: 'none',
};
