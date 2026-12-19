import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  CreditCard,
  CheckCircle2,
  Lock,
  ArrowLeft,
  PackageCheck,
  Bell,
  Star,
  Gift,
  MessageCircle,
  Tag,
  X,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { api } from '../api/client';
import { getExistingFcmTokenIfGranted, requestFcmToken } from '../firebase/firebaseApp';

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const { items, subtotal, clearCart } = useCart();
  const { settings } = useSiteSettings();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [sandboxModal, setSandboxModal] = useState(null);
  const [fcmToken, setFcmToken] = useState('');
  const [vapidKey, setVapidKey] = useState('');
  const [pushOptedIn, setPushOptedIn] = useState(false);
  const [whatsappConsent, setWhatsappConsent] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  useEffect(() => {
    api
      .getNotificationConfig()
      .then(async (cfg) => {
        const vk = cfg?.vapidKey || '';
        setVapidKey(vk);
        const existing = await getExistingFcmTokenIfGranted(vk);
        if (existing) {
          setFcmToken(existing);
          setPushOptedIn(true);
        }
      })
      .catch(() => {});
  }, []);

  const handleToggleOrderAlerts = async () => {
    if (pushOptedIn) {
      setPushOptedIn(false);
      setFcmToken('');
      return;
    }
    try {
      const token = await requestFcmToken(vapidKey);
      setFcmToken(token);
      setPushOptedIn(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const [address, setAddress] = useState({
    fullName: '',
    email: '',
    phone: '',
    addressLine: '',
    city: '',
    state: 'Gujarat',
    pincode: '',
  });

  const stdFee = Number(settings.shippingFee ?? 79);
  const cityLower = address.city.trim().toLowerCase();
  const addrLower = address.addressLine.trim().toLowerCase();
  const isIndore = cityLower.includes('indore') || (!cityLower && addrLower.includes('indore'));
  const shippingFee = subtotal === 0 || isIndore ? 0 : stdFee;
  const discountAmount = Number(appliedCoupon?.discountAmount || 0);
  const totalAmount = Math.max(0, subtotal + shippingFee - discountAmount);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponError('Please enter a reward coupon code.');
      return;
    }
    setCouponError('');
    setValidatingCoupon(true);
    try {
      const res = await api.validateRewardCoupon({
        couponCode: code,
        subtotal,
        email: address.email || undefined,
        phone: address.phone || undefined,
      });
      setAppliedCoupon({
        code,
        discountAmount: Number(res.discountAmount || 0),
        message: res.message,
      });
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err.message || 'Invalid reward coupon.');
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError('');
  };

  const [pincodeCheck, setPincodeCheck] = useState(null);
  const [checkingPincode, setCheckingPincode] = useState(false);

  const handleField = (key, val) => setAddress((prev) => ({ ...prev, [key]: val }));

  useEffect(() => {
    const pin = String(address.pincode || '').trim();
    if (!/^[1-9][0-9]{5}$/.test(pin)) {
      setPincodeCheck(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setCheckingPincode(true);
      try {
        const res = await api.checkShadowfaxServiceability(pin);
        if (!cancelled) setPincodeCheck(res);
      } catch {
        if (!cancelled) setPincodeCheck(null);
      } finally {
        if (!cancelled) setCheckingPincode(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [address.pincode]);

  const finalizeOrderSuccess = (order) => {
    try {
      const key = 'puredesi_my_orders';
      const existing = JSON.parse(localStorage.getItem(key) || '[]');
      const list = Array.isArray(existing) ? existing : [];
      const filtered = list.filter((o) => o.orderNumber !== order.orderNumber);
      filtered.unshift({
        orderNumber: order.orderNumber,
        totalAmount: order.totalAmount,
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        createdAt: order.createdAt || new Date().toISOString(),
        items: order.items || [],
        shippingAddress: order.shippingAddress || {},
      });
      localStorage.setItem(key, JSON.stringify(filtered.slice(0, 20)));
    } catch {
      // Ignore storage errors
    }
    setConfirmedOrder(order);
    clearCart();
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (items.length === 0) return;
    setError('');
    setSubmitting(true);

    try {
      // Razorpay Flow
      const { order, razorpayOrder, config } = await api.createRazorpayOrder({
        items,
        shippingAddress: address,
        whatsappConsent,
        consentSource: 'checkout',
        ...(appliedCoupon?.code ? { couponCode: appliedCoupon.code } : {}),
        ...(fcmToken ? { fcmToken } : {}),
      });

      if (config.mode === 'sandbox') {
        setSandboxModal({ order, razorpayOrder });
        setSubmitting(false);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        throw new Error('Failed to load Razorpay Checkout SDK');
      }

      const options = {
        key: config.keyId,
        amount: razorpayOrder.amount,
        currency: 'INR',
        name: 'Pure à¤¦à¥‡à¤¸à¥€ (Pure Desi)',
        description: `Order #${order.orderNumber}`,
        order_id: razorpayOrder.id,
        prefill: {
          name: address.fullName,
          email: address.email,
          contact: address.phone,
        },
        theme: { color: '#5c111e' },
        handler: async (response) => {
          try {
            const verified = await api.verifyRazorpayPayment({
              orderId: order._id,
              ...response,
            });
            finalizeOrderSuccess(verified.order);
          } catch (verErr) {
            setError(verErr.message);
          } finally {
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => setSubmitting(false),
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      setError(
        err.message.includes('Failed to fetch')
          ? 'Backend server not reachable at http://localhost:5000. Please start the Laravel server (cd server && php artisan serve --port=5000).'
          : err.message
      );
      setSubmitting(false);
    }
  };

  const handleSandboxPay = async () => {
    if (!sandboxModal) return;
    setSubmitting(true);
    try {
      const verified = await api.verifyRazorpayPayment({
        orderId: sandboxModal.order._id,
        razorpay_order_id: sandboxModal.razorpayOrder.id,
        razorpay_payment_id: `pay_sandbox_${Date.now()}`,
        razorpay_signature: 'sandbox_verified',
      });
      setSandboxModal(null);
      finalizeOrderSuccess(verified.order);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="section-pad"
        style={{ paddingTop: '3rem' }}
      >
        <div className="container" style={{ maxWidth: '720px' }}>
          <div
            style={{
              padding: '2.5rem',
              borderRadius: '26px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-warm)',
              boxShadow: 'var(--shadow-soft)',
              textAlign: 'center',
            }}
          >
            <CheckCircle2 size={58} color="#5c111e" style={{ margin: '0 auto 1rem' }} />
            <span className="eyebrow">Order & Shiprocket Confirmed</span>
            <h1 className="section-title" style={{ marginTop: '0.5rem' }}>
              Thank You, {confirmedOrder.shippingAddress.fullName}!
            </h1>
            <p style={{ color: 'var(--ink-700)', marginBottom: '1.8rem' }}>
              Your fresh Pure à¤¦à¥‡à¤¸à¥€ Bilona batch has been confirmed and queued with Shiprocket for
              glass-safe delivery.
            </p>

            <div
              style={{
                textAlign: 'left',
                padding: '1.35rem',
                borderRadius: '18px',
                background: 'var(--bg-parchment)',
                border: '1px solid var(--border-warm)',
                display: 'grid',
                gap: '0.7rem',
                marginBottom: '1.8rem',
                fontSize: '0.92rem',
              }}
            >
              <div>
                <strong>Order Number:</strong> {confirmedOrder.orderNumber}
              </div>
              <div>
                <strong>Payment:</strong>{' '}
                {`Razorpay (${confirmedOrder.paymentStatus.toUpperCase()}) â€¢ ${
                  confirmedOrder.paymentInfo?.razorpayPaymentId || 'Verified'
                }`}
              </div>
              <div>
                <strong>Total Paid / Due:</strong> â‚¹{confirmedOrder.totalAmount}
                {Number(confirmedOrder.discountAmount || 0) > 0 && (
                  <span style={{ color: '#7a192a', fontWeight: 700, marginLeft: '0.5rem' }}>
                    (Saved â‚¹{confirmedOrder.discountAmount} with {confirmedOrder.couponCode})
                  </span>
                )}
              </div>
              {confirmedOrder.shiprocketInfo?.synced && (
                <>
                  <div style={{ borderTop: '1px dashed rgba(92, 17, 30,0.2)', paddingTop: '0.6rem' }}>
                    <strong>Shiprocket Shipment ID:</strong>{' '}
                    {confirmedOrder.shiprocketInfo.shipmentId}
                  </div>
                  <div>
                    <strong>AWB Tracking Code:</strong>{' '}
                    <span style={{ color: 'var(--forest-800)', fontWeight: 700 }}>
                      {confirmedOrder.shiprocketInfo.awbCode || 'Pending Assignment'}
                    </span>
                  </div>
                  <div>
                    <strong>Courier Partner:</strong> {confirmedOrder.shiprocketInfo.courierName}
                  </div>
                </>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.9rem', justifyContent: 'center' }}>
              <Link
                to={`/track-order?q=${confirmedOrder.orderNumber}`}
                className="btn-primary"
              >
                <PackageCheck size={17} /> Track Shipment Live
              </Link>
              <Link
                to={`/reviews?order=${confirmedOrder.orderNumber}`}
                className="btn-gold"
              >
                <Star size={17} /> Rate &amp; Review Order
              </Link>
              <Link to="/my-rewards" className="btn-outline">
                <Gift size={17} /> My Loyalty Rewards
              </Link>
              <Link to="/shop" className="btn-outline">
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="section-pad"
      style={{ paddingTop: '2.5rem' }}
    >
      <div className="container">
        <Link
          to="/shop"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            fontSize: '0.88rem',
            fontWeight: 600,
            color: 'var(--forest-800)',
            marginBottom: '1.2rem',
          }}
        >
          <ArrowLeft size={16} /> Back to Shop
        </Link>

        <h1 className="section-title" style={{ marginBottom: '1.8rem' }}>
          Secure Checkout
        </h1>

        {items.length === 0 ? (
          <div
            style={{
              padding: '3rem',
              borderRadius: '22px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-warm)',
              textAlign: 'center',
            }}
          >
            <p style={{ fontSize: '1.05rem', color: 'var(--ink-700)' }}>Your basket is empty.</p>
            <Link to="/shop" className="btn-primary">
              Browse Pure à¤¦à¥‡à¤¸à¥€ Ghee
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handlePlaceOrder}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
              gap: '2.2rem',
              alignItems: 'start',
            }}
          >
            {/* Left: Address & Payment */}
            <div style={{ display: 'grid', gap: '1.5rem' }}>
              <div
                style={{
                  padding: '1.75rem',
                  borderRadius: '22px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                <h2 style={{ margin: '0 0 1.1rem', fontSize: '1.55rem', color: 'var(--forest-800)' }}>
                  1. Delivery Details (Shiprocket Express)
                </h2>
                <div style={{ display: 'grid', gap: '0.9rem' }}>
                  <input
                    required
                    placeholder="Full Name *"
                    value={address.fullName}
                    onChange={(e) => handleField('fullName', e.target.value)}
                    style={inputStyle}
                  />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                    <input
                      required
                      type="email"
                      placeholder="Email Address *"
                      value={address.email}
                      onChange={(e) => handleField('email', e.target.value)}
                      style={inputStyle}
                    />
                    <input
                      required
                      type="tel"
                      placeholder="10-digit Mobile *"
                      value={address.phone}
                      onChange={(e) => handleField('phone', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <input
                    required
                    placeholder="House / Flat No., Street, Landmark *"
                    value={address.addressLine}
                    onChange={(e) => handleField('addressLine', e.target.value)}
                    style={inputStyle}
                  />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.85rem' }}>
                    <input
                      required
                      placeholder="City *"
                      value={address.city}
                      onChange={(e) => handleField('city', e.target.value)}
                      style={inputStyle}
                    />
                    <input
                      required
                      placeholder="State *"
                      value={address.state}
                      onChange={(e) => handleField('state', e.target.value)}
                      style={inputStyle}
                    />
                    <input
                      required
                      placeholder="Pincode *"
                      value={address.pincode}
                      onChange={(e) => handleField('pincode', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  {(checkingPincode || pincodeCheck) && (
                    <div
                      style={{
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        padding: '0.5rem 0.85rem',
                        borderRadius: '10px',
                        background: checkingPincode
                          ? 'var(--bg-ivory)'
                          : pincodeCheck?.serviceable
                          ? '#e7f4ec'
                          : '#fdecec',
                        color: checkingPincode
                          ? 'var(--ink-700)'
                          : pincodeCheck?.serviceable
                          ? '#5c111e'
                          : '#9c2b2b',
                      }}
                    >
                      {checkingPincode
                        ? 'Checking Shadowfax delivery serviceability...'
                        : pincodeCheck?.message}
                    </div>
                  )}
                </div>
              </div>

              <div
                style={{
                  padding: '1.75rem',
                  borderRadius: '22px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                <h2 style={{ margin: '0 0 1.1rem', fontSize: '1.55rem', color: 'var(--forest-800)' }}>
                  2. Payment Method
                </h2>
                <div style={{ display: 'grid', gap: '0.8rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.8rem',
                      padding: '1rem',
                      borderRadius: '14px',
                      border: '2px solid var(--forest-800)',
                      background: 'var(--bg-parchment)',
                    }}
                  >
                    <CreditCard size={20} color="#5c111e" />
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--forest-800)' }}>
                        Razorpay Online (UPI, Cards, Netbanking)
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-500)' }}>
                        Instant verification &amp; priority Shiprocket dispatch
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Order Summary */}
            <div
              style={{
                padding: '1.75rem',
                borderRadius: '22px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-warm)',
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <h2 style={{ margin: '0 0 1rem', fontSize: '1.55rem', color: 'var(--forest-800)' }}>
                Order Summary
              </h2>
              <div style={{ display: 'grid', gap: '0.8rem', marginBottom: '1.2rem' }}>
                {items.map((item) => (
                  <div
                    key={`${item.productId}-${item.size}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '0.9rem',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, color: 'var(--forest-800)' }}>{item.name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-500)' }}>
                        {item.size} Ã— {item.qty}
                      </div>
                    </div>
                    <div style={{ fontWeight: 700 }}>â‚¹{item.price * item.qty}</div>
                  </div>
                ))}
              </div>

              <div
                style={{
                  borderTop: '1px solid var(--border-warm)',
                  paddingTop: '0.9rem',
                  display: 'grid',
                  gap: '0.45rem',
                  fontSize: '0.92rem',
                  marginBottom: '1rem',
                }}
              >
                {/* Loyalty Reward Coupon Input */}
                <div
                  style={{
                    padding: '0.75rem',
                    borderRadius: '14px',
                    background: 'var(--bg-ivory)',
                    border: '1px solid var(--border-warm)',
                    marginBottom: '0.45rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 700, color: 'var(--forest-800)', marginBottom: '0.45rem' }}>
                    <Tag size={14} color="#b07314" /> Have a Loyalty Reward Code?
                  </div>
                  {appliedCoupon ? (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        padding: '0.5rem 0.75rem',
                        borderRadius: '10px',
                        background: '#e7f4ec',
                        color: '#5c111e',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                      }}
                    >
                      <span>
                        {appliedCoupon.code} applied (-â‚¹{appliedCoupon.discountAmount})
                      </span>
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        style={{ background: 'transparent', border: 'none', color: '#9c2b2b', display: 'inline-flex', alignItems: 'center' }}
                        aria-label="Remove coupon"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: '0.45rem' }}>
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="e.g. PD159-XXXXXX"
                        style={{ ...inputStyle, padding: '0.52rem 0.75rem', fontSize: '0.84rem', flex: 1 }}
                      />
                      <button
                        type="button"
                        disabled={validatingCoupon}
                        onClick={handleApplyCoupon}
                        className="btn-outline"
                        style={{ padding: '0.5rem 0.9rem', fontSize: '0.8rem' }}
                      >
                        {validatingCoupon ? 'Checking...' : 'Apply'}
                      </button>
                    </div>
                  )}
                  {couponError && (
                    <div style={{ marginTop: '0.4rem', fontSize: '0.78rem', color: '#9c2b2b', fontWeight: 600 }}>
                      {couponError}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Subtotal</span>
                  <span>â‚¹{subtotal}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Shiprocket Glass-Safe Shipping</span>
                  <span style={{ color: shippingFee === 0 ? '#7a192a' : 'inherit', fontWeight: 600 }}>
                    {shippingFee === 0 ? (isIndore ? 'FREE (Indore)' : 'FREE') : `â‚¹${shippingFee}`}
                  </span>
                </div>
                {discountAmount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#7a192a', fontWeight: 700 }}>
                    <span>Loyalty Reward ({appliedCoupon?.code})</span>
                    <span>-â‚¹{discountAmount}</span>
                  </div>
                )}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '1.15rem',
                    fontWeight: 700,
                    color: 'var(--forest-800)',
                    paddingTop: '0.5rem',
                    borderTop: '1px dashed var(--border-warm)',
                  }}
                >
                  <span>Total</span>
                  <span>â‚¹{totalAmount}</span>
                </div>
              </div>

              {/* Optional WhatsApp Notification & Loyalty Rewards Consent (unchecked by default) */}
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.65rem',
                  padding: '0.8rem 0.95rem',
                  borderRadius: '14px',
                  background: whatsappConsent ? '#e7f4ec' : 'var(--bg-ivory)',
                  border: whatsappConsent ? '1.5px solid #5c111e' : '1px solid var(--border-warm)',
                  marginBottom: '0.85rem',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={whatsappConsent}
                  onChange={(e) => setWhatsappConsent(e.target.checked)}
                  style={{ marginTop: '0.2rem', width: '16px', height: '16px', accentColor: '#5c111e', flexShrink: 0 }}
                />
                <div style={{ fontSize: '0.8rem', lineHeight: 1.45, color: 'var(--ink-700)' }}>
                  <div style={{ fontWeight: 700, color: 'var(--forest-800)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <MessageCircle size={14} color="#5c111e" />
                    Yes, send me order updates and Pure Desi Loyalty Rewards notifications on WhatsApp.
                  </div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--ink-500)', marginTop: '0.2rem' }}>
                    Optional. Track your 5-step â‚¹159 reward progress on WhatsApp. Reply STOP anytime or manage preferences in My Rewards.
                  </div>
                </div>
              </label>

              {error && (
                <div
                  style={{
                    padding: '0.75rem 1rem',
                    borderRadius: '12px',
                    background: '#fdecec',
                    color: '#9c2b2b',
                    fontSize: '0.84rem',
                    marginBottom: '1rem',
                  }}
                >
                  {error}
                </div>
              )}

              <button
                type="button"
                onClick={handleToggleOrderAlerts}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  padding: '0.6rem 0.9rem',
                  borderRadius: '12px',
                  border: pushOptedIn ? '1.5px solid #5c111e' : '1px dashed var(--border-warm)',
                  background: pushOptedIn ? '#f6e8ea' : 'var(--bg-ivory)',
                  color: '#5c111e',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  marginBottom: '0.85rem',
                  cursor: 'pointer',
                }}
              >
                <Bell size={15} />
                {pushOptedIn
                  ? 'Live Order & Dispatch Push Alerts Enabled'
                  : 'Notify Me on Dispatch & Delivery (Browser Push)'}
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary"
                style={{ width: '100%' }}
              >
                <Lock size={16} />
                {submitting
                  ? 'Processing Order...'
                  : `Pay â‚¹${totalAmount} with Razorpay`}
              </button>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                  marginTop: '0.9rem',
                  fontSize: '0.78rem',
                  color: 'var(--ink-500)',
                }}
              >
                <ShieldCheck size={15} color="#5c111e" />
                <span>256-bit Encrypted â€¢ Shiprocket Tracked Delivery</span>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Razorpay Sandbox Simulator Modal (used when RAZORPAY_KEY_ID is placeholder) */}
      <AnimatePresence>
        {sandboxModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(61, 11, 20,0.55)',
              backdropFilter: 'blur(5px)',
              zIndex: 120,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1rem',
            }}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              style={{
                width: 'min(420px, 100%)',
                borderRadius: '24px',
                background: '#fffdf8',
                overflow: 'hidden',
                boxShadow: '0 24px 60px rgba(0,0,0,0.28)',
              }}
            >
              <div style={{ background: '#5c111e', color: '#fbf7ee', padding: '1.25rem 1.5rem' }}>
                <div style={{ fontSize: '0.75rem', opacity: 0.85, textTransform: 'uppercase' }}>
                  Razorpay Test Checkout (Sandbox Mode)
                </div>
                <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.2rem' }}>
                  Pure à¤¦à¥‡à¤¸à¥€ â€¢ â‚¹{sandboxModal.order.totalAmount}
                </div>
                <div style={{ fontSize: '0.78rem', opacity: 0.8 }}>
                  Order #{sandboxModal.order.orderNumber}
                </div>
              </div>
              <div style={{ padding: '1.5rem' }}>
                <p style={{ fontSize: '0.88rem', color: 'var(--ink-700)', marginTop: 0 }}>
                  Running in local Razorpay Sandbox mode. Click below to simulate a successful UPI /
                  Card payment and trigger Shiprocket AWB dispatch.
                </p>
                <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.2rem' }}>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSandboxPay}
                    className="btn-primary"
                    style={{ flex: 1 }}
                  >
                    {submitting ? 'Verifying...' : 'Simulate Payment Success'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSandboxModal(null)}
                    className="btn-outline"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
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
