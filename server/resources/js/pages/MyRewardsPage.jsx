import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Gift,
  Check,
  Copy,
  ShoppingBag,
  ShieldCheck,
  QrCode,
  MessageCircle,
  LogOut,
  Mail,
  Package,
  Sparkles,
  CheckCircle2,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { api, getCustomerToken, setCustomerToken } from '../api/client';
import SeoHead from '../components/SeoHead';

export default function MyRewardsPage() {
  const [searchParams] = useSearchParams();
  const qrParam = searchParams.get('qr') || '';

  const [token, setToken] = useState(getCustomerToken);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(getCustomerToken()));
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [copiedCode, setCopiedCode] = useState('');

  // Verification gate state
  const [authMode, setAuthMode] = useState('order'); // 'order' | 'otp'
  const [orderNumber, setOrderNumber] = useState('');
  const [contact, setContact] = useState('');
  const [otpIdentifier, setOtpIdentifier] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [prefBusy, setPrefBusy] = useState(false);

  const loadRewards = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.getMyRewards();
      setData(res);
    } catch (err) {
      if (err?.status === 401) {
        setCustomerToken('');
        setToken('');
        setData(null);
      } else {
        setError(err.message || 'Could not load your loyalty rewards.');
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadRewards();
  }, [loadRewards]);

  const handleOrderVerify = async (e) => {
    e.preventDefault();
    setAuthBusy(true);
    setError('');
    try {
      const res = await api.verifyRewardOrder({ orderNumber, contact });
      setCustomerToken(res.token);
      setToken(res.token);
    } catch (err) {
      setError(err.message || 'Verification failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setAuthBusy(true);
    setError('');
    try {
      const res = await api.requestRewardOtp(otpIdentifier);
      setOtpSent(true);
      setStatusMsg(res.message || 'OTP sent to your registered email.');
    } catch (err) {
      setError(err.message || 'Could not send OTP.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setAuthBusy(true);
    setError('');
    try {
      const res = await api.verifyRewardOtp(otpIdentifier, otpCode);
      setCustomerToken(res.token);
      setToken(res.token);
    } catch (err) {
      setError(err.message || 'Invalid OTP code.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleToggleMarketing = async (nextVal) => {
    setPrefBusy(true);
    setError('');
    setStatusMsg('');
    try {
      const res = await api.updateRewardPreferences({
        whatsappMarketingConsent: nextVal,
        whatsappTransactionalConsent: nextVal,
      });
      setData((prev) => (prev ? { ...prev, whatsapp: { ...prev.whatsapp, ...res.whatsapp } } : prev));
      setStatusMsg(res.message || 'WhatsApp preference updated.');
    } catch (err) {
      setError(err.message || 'Could not update WhatsApp preference.');
    } finally {
      setPrefBusy(false);
    }
  };

  const handleCopy = (code) => {
    if (!code) return;
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 2200);
  };

  const handleSignOut = () => {
    setCustomerToken('');
    setToken('');
    setData(null);
    setStatusMsg('');
  };

  const cycle = data?.currentCycle;
  const program = data?.program;
  const activeReward = data?.activeReward;
  const rewards = data?.rewards || [];
  const whatsapp = data?.whatsapp || {};

  const cycleSize = Number(cycle?.cycleSize || program?.cycleSize || 5);
  const completedCount = Number(cycle?.completedOrdersCount || 0);
  const remainingOrders = Number(cycle?.remainingOrders ?? Math.max(0, cycleSize - completedCount));

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="section-pad"
      style={{ paddingTop: '2.8rem' }}
    >
      <SeoHead
        title="My Rewards — 5-Step Loyalty Program"
        description="Track your 5-step Pure Desi Loyalty Rewards progress, unlock ₹159 OFF coupons, and manage WhatsApp notifications."
        path="/my-rewards"
      />

      <div className="container" style={{ maxWidth: '940px' }}>
        <div style={{ textAlign: 'center', marginBottom: '2.2rem' }}>
          <span className="eyebrow">Pure Desi Loyalty Rewards</span>
          <h1 className="section-title">My Rewards &amp; 5-Step Journey</h1>
          <p className="section-subtitle" style={{ margin: '0 auto' }}>
            Your very first order completes Circle 1 immediately! Complete 5 eligible Pure Desi orders to unlock a ₹{program?.rewardAmount || 159} reward coupon for your next order.
          </p>
        </div>

        {!token ? (
          <div
            style={{
              maxWidth: '540px',
              margin: '0 auto',
              padding: '2rem',
              borderRadius: '26px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-warm)',
              boxShadow: 'var(--shadow-soft)',
            }}
          >
            {qrParam && (
              <div
                style={{
                  marginBottom: '1.2rem',
                  padding: '0.85rem 1rem',
                  borderRadius: '14px',
                  background: '#e7f4ec',
                  color: '#143d29',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.55rem',
                }}
              >
                <QrCode size={18} />
                <span>
                  Thank-you card QR detected! Verify your account below to view your private Loyalty Rewards progress.
                </span>
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.5rem' }}>
              <ShieldCheck size={20} color="#143d29" />
              <h2 style={{ margin: 0, fontSize: '1.45rem', color: 'var(--forest-800)' }}>
                Verify Your Account
              </h2>
            </div>
            <p style={{ margin: '0 0 1.25rem', fontSize: '0.88rem', color: 'var(--ink-700)' }}>
              For your privacy, rewards are visible only after verifying your order or email OTP.
            </p>

            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem' }}>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('order');
                  setError('');
                }}
                style={{
                  flex: 1,
                  padding: '0.6rem 0.9rem',
                  borderRadius: '12px',
                  border: authMode === 'order' ? '1.5px solid #143d29' : '1px solid var(--border-warm)',
                  background: authMode === 'order' ? '#143d29' : 'var(--bg-ivory)',
                  color: authMode === 'order' ? '#f6dfad' : 'var(--forest-800)',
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
                  flex: 1,
                  padding: '0.6rem 0.9rem',
                  borderRadius: '12px',
                  border: authMode === 'otp' ? '1.5px solid #143d29' : '1px solid var(--border-warm)',
                  background: authMode === 'otp' ? '#143d29' : 'var(--bg-ivory)',
                  color: authMode === 'otp' ? '#f6dfad' : 'var(--forest-800)',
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
                  fontSize: '0.84rem',
                  marginBottom: '1rem',
                  fontWeight: 600,
                }}
              >
                {error}
              </div>
            )}

            {statusMsg && (
              <div
                style={{
                  padding: '0.75rem 1rem',
                  borderRadius: '12px',
                  background: '#e7f4ec',
                  color: '#143d29',
                  fontSize: '0.84rem',
                  marginBottom: '1rem',
                  fontWeight: 600,
                }}
              >
                {statusMsg}
              </div>
            )}

            {authMode === 'order' ? (
              <form onSubmit={handleOrderVerify} style={{ display: 'grid', gap: '0.85rem' }}>
                <input
                  required
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="Order Number (e.g. PD-123456)"
                  style={inputStyle}
                />
                <input
                  required
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="Checkout Email or 10-digit Mobile"
                  style={inputStyle}
                />
                <button type="submit" disabled={authBusy} className="btn-primary" style={{ width: '100%' }}>
                  {authBusy ? 'Verifying...' : 'Unlock My Rewards'}
                </button>
              </form>
            ) : (
              <form onSubmit={otpSent ? handleVerifyOtp : handleRequestOtp} style={{ display: 'grid', gap: '0.85rem' }}>
                <input
                  required
                  value={otpIdentifier}
                  onChange={(e) => setOtpIdentifier(e.target.value)}
                  placeholder="Registered Email or Mobile Number"
                  style={inputStyle}
                  disabled={otpSent}
                />
                {otpSent && (
                  <input
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="Enter 6-digit Email OTP"
                    style={inputStyle}
                  />
                )}
                <button type="submit" disabled={authBusy} className="btn-primary" style={{ width: '100%' }}>
                  {authBusy ? 'Please wait...' : otpSent ? 'Verify OTP & Open Rewards' : 'Send Verification OTP'}
                </button>
                {otpSent && (
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setOtpCode('');
                    }}
                    className="btn-outline"
                    style={{ width: '100%' }}
                  >
                    Use a different email / mobile
                  </button>
                )}
              </form>
            )}
          </div>
        ) : loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--forest-800)', fontWeight: 600 }}>
            Loading your Pure Desi Loyalty Rewards...
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '1.5rem' }}>
            {/* Top Account Bar */}
            <div
              style={{
                padding: '1rem 1.35rem',
                borderRadius: '18px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-warm)',
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, color: 'var(--forest-800)', fontSize: '1.05rem' }}>
                  Namaste, {data?.customer?.name || 'Pure Desi Patron'}
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--ink-500)' }}>
                  {data?.customer?.email} {whatsapp?.phoneNumber ? `• ${whatsapp.phoneNumber}` : ''} • Total Eligible Orders:{' '}
                  <strong>{data?.eligibleOrdersCount ?? 0}</strong>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="btn-outline"
                style={{ padding: '0.45rem 0.9rem', fontSize: '0.8rem' }}
              >
                <LogOut size={14} /> Switch Account
              </button>
            </div>

            {error && (
              <div style={{ padding: '0.85rem 1.1rem', borderRadius: '14px', background: '#fdecec', color: '#9c2b2b', fontWeight: 600, fontSize: '0.88rem' }}>
                {error}
              </div>
            )}
            {statusMsg && (
              <div style={{ padding: '0.85rem 1.1rem', borderRadius: '14px', background: '#e7f4ec', color: '#143d29', fontWeight: 600, fontSize: '0.88rem' }}>
                {statusMsg}
              </div>
            )}

            {/* Five-Circle Progress Card */}
            <div
              style={{
                padding: '2rem',
                borderRadius: '26px',
                background: 'linear-gradient(135deg, #0e2c1d 0%, #143d29 100%)',
                color: '#fbf7ee',
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '1.4rem' }}>
                <div>
                  <div style={{ fontSize: '0.76rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#e5a93b' }}>
                    Cycle #{cycle?.cycleNumber || 1} • {cycle?.status === 'unlocked' ? 'Reward Unlocked!' : 'Active Progress'}
                  </div>
                  <h2 style={{ margin: '0.25rem 0 0', fontSize: '1.85rem', color: '#fbf7ee' }}>
                    {completedCount} of {cycleSize} Orders Completed
                  </h2>
                </div>
                <div
                  style={{
                    padding: '0.65rem 1.1rem',
                    borderRadius: '16px',
                    background: 'rgba(229, 169, 59, 0.16)',
                    border: '1px solid rgba(246, 223, 173, 0.35)',
                    textAlign: 'right',
                  }}
                >
                  <div style={{ fontSize: '0.72rem', color: '#f6dfad', textTransform: 'uppercase', fontWeight: 700 }}>
                    Cycle Reward
                  </div>
                  <div className="font-serif" style={{ fontSize: '1.7rem', fontWeight: 700, color: '#e5a93b', lineHeight: 1.1 }}>
                    ₹{program?.rewardAmount || 159} OFF
                  </div>
                </div>
              </div>

              {/* 5 Circles */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${cycleSize}, minmax(0, 1fr))`,
                  gap: '0.75rem',
                  marginBottom: '1.4rem',
                }}
              >
                {Array.from({ length: cycleSize }, (_, idx) => {
                  const stepNum = idx + 1;
                  const filled = stepNum <= completedCount;
                  const stamp = (cycle?.stamps || []).find((s) => Number(s.stepNumber) === stepNum);
                  return (
                    <div
                      key={stepNum}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.45rem',
                        textAlign: 'center',
                      }}
                    >
                      <div
                        style={{
                          width: '56px',
                          height: '56px',
                          borderRadius: '999px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: filled
                            ? 'linear-gradient(135deg, #e5a93b, #c88a1e)'
                            : 'rgba(255,255,255,0.08)',
                          border: filled ? '2px solid #f6dfad' : '2px dashed rgba(246,223,173,0.35)',
                          color: filled ? '#0e2c1d' : '#f6dfad',
                          fontWeight: 800,
                          fontSize: '1.1rem',
                          boxShadow: filled ? '0 8px 20px rgba(229,169,59,0.3)' : 'none',
                        }}
                      >
                        {filled ? <Check size={24} strokeWidth={3} /> : stepNum}
                      </div>
                      <div style={{ fontSize: '0.74rem', fontWeight: 600, color: filled ? '#f6dfad' : '#b6ac98' }}>
                        {filled ? (stamp?.orderNumber ? `#${stamp.orderNumber}` : `Order ${stepNum}`) : `Step ${stepNum}`}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '1rem',
                  paddingTop: '1rem',
                  borderTop: '1px solid rgba(246,223,173,0.18)',
                  fontSize: '0.9rem',
                  color: '#e5dcc8',
                }}
              >
                <span>
                  {remainingOrders > 0 ? (
                    completedCount === 1 ? (
                      <>
                        Great start! Circle 1 of {cycleSize} is completed from your very first order — complete{' '}
                        <strong>{remainingOrders}</strong> more eligible{' '}
                        {remainingOrders === 1 ? 'order' : 'orders'} to unlock ₹{program?.rewardAmount || 159} OFF!
                      </>
                    ) : (
                      <>
                        Complete <strong>{remainingOrders}</strong> more eligible{' '}
                        {remainingOrders === 1 ? 'order' : 'orders'} to unlock ₹{program?.rewardAmount || 159} OFF!
                      </>
                    )
                  ) : (
                    <>
                      <Sparkles size={15} style={{ display: 'inline', verticalAlign: 'middle' }} /> All {cycleSize} circles complete! Your reward coupon is unlocked below.
                    </>
                  )}
                </span>
                <Link to="/shop" className="btn-gold" style={{ padding: '0.6rem 1.25rem', fontSize: '0.86rem' }}>
                  <ShoppingBag size={15} /> Shop Pure Desi Ghee
                </Link>
              </div>
            </div>

            {/* Active Unlocked Reward + Personal QR Code */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
                gap: '1.25rem',
              }}
            >
              {/* Coupon Box */}
              <div
                style={{
                  padding: '1.5rem',
                  borderRadius: '22px',
                  background: 'var(--bg-card)',
                  border: activeReward ? '2px solid #c88a1e' : '1px solid var(--border-warm)',
                  boxShadow: 'var(--shadow-soft)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '1rem',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--forest-800)', fontWeight: 700, fontSize: '1.15rem' }}>
                    <Gift size={20} color="#c88a1e" />
                    <span>{activeReward ? 'Your Unlocked ₹' + activeReward.rewardAmount + ' Reward' : 'Reward Status'}</span>
                  </div>

                  {activeReward ? (
                    <div style={{ marginTop: '1rem' }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.75rem',
                          padding: '0.9rem 1rem',
                          borderRadius: '14px',
                          background: 'var(--bg-parchment)',
                          border: '1.5px dashed #c88a1e',
                        }}
                      >
                        <code style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--forest-800)', letterSpacing: '0.06em' }}>
                          {activeReward.rewardCode}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy(activeReward.rewardCode)}
                          className="btn-primary"
                          style={{ padding: '0.45rem 0.9rem', fontSize: '0.8rem' }}
                        >
                          {copiedCode === activeReward.rewardCode ? <Check size={14} /> : <Copy size={14} />}
                          {copiedCode === activeReward.rewardCode ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <div style={{ marginTop: '0.8rem', fontSize: '0.85rem', color: 'var(--ink-700)', display: 'grid', gap: '0.25rem' }}>
                        <div>
                          <strong>Reward Amount:</strong> ₹{activeReward.rewardAmount} OFF
                        </div>
                        <div>
                          <strong>Minimum Order:</strong>{' '}
                          {activeReward.minOrderAmount > 0 ? `₹${activeReward.minOrderAmount}` : 'No minimum order'}
                        </div>
                        <div>
                          <strong>Valid Until:</strong>{' '}
                          {activeReward.expiresAt
                            ? new Date(activeReward.expiresAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : 'No expiry'}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p style={{ color: 'var(--ink-700)', fontSize: '0.9rem', marginTop: '0.75rem' }}>
                      You currently have <strong>{remainingOrders}</strong> eligible delivered{' '}
                      {remainingOrders === 1 ? 'order' : 'orders'} remaining in Cycle #{cycle?.cycleNumber || 1} before your ₹{program?.rewardAmount || 159} reward unlocks.
                    </p>
                  )}
                </div>

                <Link to="/shop" className="btn-primary" style={{ width: '100%' }}>
                  <ShoppingBag size={16} /> Shop Now &amp; Redeem
                </Link>
              </div>

              {/* QR Code Card */}
              <div
                style={{
                  padding: '1.5rem',
                  borderRadius: '22px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-warm)',
                  boxShadow: 'var(--shadow-soft)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  gap: '0.75rem',
                }}
              >
                <div style={{ fontWeight: 700, color: 'var(--forest-800)', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <QrCode size={18} color="#143d29" /> Your Loyalty Card QR
                </div>
                {cycle?.qrSvg && (
                  <div
                    style={{
                      width: '150px',
                      height: '150px',
                      padding: '0.6rem',
                      borderRadius: '16px',
                      background: '#fff',
                      border: '1px solid var(--border-warm)',
                    }}
                    dangerouslySetInnerHTML={{ __html: cycle.qrSvg }}
                  />
                )}
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)', maxWidth: '280px' }}>
                  Scan this QR code anytime to quickly return to your My Rewards progress card.
                </div>
              </div>
            </div>

            {/* WhatsApp Preferences & Notification Status */}
            <div
              style={{
                padding: '1.5rem',
                borderRadius: '22px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-warm)',
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, fontSize: '1.1rem', color: 'var(--forest-800)' }}>
                    <MessageCircle size={19} color="#143d29" />
                    <span>WhatsApp Loyalty Notifications</span>
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--ink-700)', marginTop: '0.25rem' }}>
                    {whatsapp.marketingConsent ? (
                      <span style={{ color: '#0f5132', fontWeight: 600 }}>
                        <CheckCircle2 size={14} style={{ display: 'inline', verticalAlign: 'middle' }} /> Opted In
                        {whatsapp.consentedAt ? ` since ${new Date(whatsapp.consentedAt).toLocaleDateString('en-IN')}` : ''}
                      </span>
                    ) : whatsapp.optedOut ? (
                      <span style={{ color: '#9c2b2b', fontWeight: 600 }}>
                        <AlertCircle size={14} style={{ display: 'inline', verticalAlign: 'middle' }} /> Opted Out
                        {whatsapp.optedOutAt ? ` on ${new Date(whatsapp.optedOutAt).toLocaleDateString('en-IN')}` : ''}
                      </span>
                    ) : (
                      <span style={{ color: '#856404', fontWeight: 600 }}>
                        <Clock size={14} style={{ display: 'inline', verticalAlign: 'middle' }} /> Not opted in yet
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={prefBusy}
                  onClick={() => handleToggleMarketing(!whatsapp.marketingConsent)}
                  className={whatsapp.marketingConsent ? 'btn-outline' : 'btn-primary'}
                  style={{ padding: '0.55rem 1.1rem', fontSize: '0.84rem' }}
                >
                  {prefBusy
                    ? 'Updating...'
                    : whatsapp.marketingConsent
                    ? 'Disable WhatsApp Loyalty Messages'
                    : 'Enable WhatsApp Loyalty Messages'}
                </button>
              </div>

              {Array.isArray(whatsapp.recentNotifications) && whatsapp.recentNotifications.length > 0 && (
                <div style={{ marginTop: '1rem', paddingTop: '0.9rem', borderTop: '1px solid var(--border-warm)' }}>
                  <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--ink-500)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                    Recent WhatsApp Updates
                  </div>
                  <div style={{ display: 'grid', gap: '0.4rem' }}>
                    {whatsapp.recentNotifications.map((n) => (
                      <div key={n.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: 'var(--ink-700)' }}>
                        <span>{String(n.message_type || '').replaceAll('_', ' ')}</span>
                        <span style={{ fontWeight: 700, color: 'var(--forest-800)' }}>{n.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Reward Coupons History */}
            {rewards.length > 0 && (
              <div
                style={{
                  padding: '1.5rem',
                  borderRadius: '22px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                <h3 style={{ margin: '0 0 1rem', color: 'var(--forest-800)' }}>All Your Reward Coupons</h3>
                <div style={{ display: 'grid', gap: '0.75rem' }}>
                  {rewards.map((r) => (
                    <div
                      key={r._id}
                      style={{
                        padding: '0.9rem 1.1rem',
                        borderRadius: '14px',
                        background: 'var(--bg-ivory)',
                        border: '1px solid var(--border-warm)',
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.75rem',
                      }}
                    >
                      <div>
                        <code style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--forest-800)' }}>{r.rewardCode}</code>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)' }}>
                          ₹{r.rewardAmount} OFF • Issued {r.issuedAt ? new Date(r.issuedAt).toLocaleDateString('en-IN') : ''}
                          {r.expiresAt ? ` • Expires ${new Date(r.expiresAt).toLocaleDateString('en-IN')}` : ''}
                        </div>
                      </div>
                      <span
                        style={{
                          padding: '0.22rem 0.68rem',
                          borderRadius: '999px',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          background: r.status === 'active' ? '#d4edda' : r.status === 'redeemed' ? '#e8eef5' : '#fdecec',
                          color: r.status === 'active' ? '#0f5132' : r.status === 'redeemed' ? '#1e4b7a' : '#9c2b2b',
                        }}
                      >
                        {r.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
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
