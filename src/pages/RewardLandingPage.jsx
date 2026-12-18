import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Gift,
  Copy,
  Check,
  ShoppingBag,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { api } from '../api/client';
import SeoHead from '../components/SeoHead';

const STATUS_META = {
  active: {
    label: 'Active & Ready to Redeem',
    bg: '#e7f4ec',
    color: '#143d29',
    border: '#b5dcc4',
  },
  reserved: {
    label: 'In Checkout Reservation',
    bg: '#fff3cd',
    color: '#856404',
    border: '#f0d78c',
  },
  redeemed: {
    label: 'Already Redeemed',
    bg: '#e8eef5',
    color: '#1e4b7a',
    border: '#c2d4e8',
  },
  expired: {
    label: 'Expired',
    bg: '#fdecec',
    color: '#9c2b2b',
    border: '#f1c1c1',
  },
  disabled: {
    label: 'Disabled',
    bg: '#fdecec',
    color: '#9c2b2b',
    border: '#f1c1c1',
  },
  cancelled: {
    label: 'Cancelled',
    bg: '#fdecec',
    color: '#9c2b2b',
    border: '#f1c1c1',
  },
};

export default function RewardLandingPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(Boolean(code));
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!code) return;
    let active = true;
    api
      .getRewardLanding(code)
      .then((res) => {
        if (active) {
          setData(res);
          setError('');
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Reward code not found.');
          setData(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [code]);

  const reward = data?.reward;
  const program = data?.program;
  const statusMeta = STATUS_META[reward?.status] || STATUS_META.active;

  const handleCopy = async () => {
    if (!reward?.couponCode) return;
    try {
      await navigator.clipboard.writeText(reward.couponCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored
    }
  };

  const handleShopNow = () => {
    if (reward?.couponCode && reward?.isRedeemable) {
      try {
        sessionStorage.setItem('puredesi_active_coupon', reward.couponCode);
      } catch {
        // Ignore storage error
      }
      navigate(`/shop?coupon=${encodeURIComponent(reward.couponCode)}`);
      return;
    }
    navigate('/shop');
  };

  if (!code) {
    return (
      <div className="section-pad">
        <div className="container" style={{ maxWidth: '720px', textAlign: 'center' }}>
          <span className="eyebrow">Pure देसी Rewards</span>
          <h1 className="section-title">Scan Your Parcel Reward Card</h1>
          <p className="section-subtitle" style={{ margin: '0 auto 1.5rem' }}>
            Scan the QR code printed on your Pure Desi loyalty card or access all your earned rewards
            in your customer rewards portal.
          </p>
          <div style={{ display: 'flex', gap: '0.9rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/my-rewards" className="btn-primary">
              <Sparkles size={16} /> View My Rewards
            </Link>
            <Link to="/shop" className="btn-outline">
              Shop Pure देसी Ghee
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="section-pad"
      style={{ paddingTop: '2.75rem' }}
    >
      <SeoHead
        title={reward ? `₹${reward.discountAmount} OFF Loyalty Reward (${reward.couponCode})` : 'Pure Desi Loyalty Reward'}
        description="Thank you for choosing Pure Desi. Redeem your ₹100 OFF repeat purchase loyalty coupon on authentic A2 Gir Cow Bilona Ghee."
        path={`/reward/${code}`}
      />

      <div className="container" style={{ maxWidth: '880px' }}>
        {loading ? (
          <div
            style={{
              padding: '3rem',
              borderRadius: '26px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-warm)',
              textAlign: 'center',
              color: 'var(--forest-800)',
              fontWeight: 600,
            }}
          >
            Verifying your Pure देसी loyalty reward...
          </div>
        ) : error || !reward ? (
          <div
            style={{
              padding: '2.75rem',
              borderRadius: '26px',
              background: 'var(--bg-card)',
              border: '1px solid #f1c1c1',
              textAlign: 'center',
            }}
          >
            <AlertTriangle size={48} color="#9c2b2b" style={{ margin: '0 auto 1rem' }} />
            <h1 className="section-title" style={{ fontSize: '2rem' }}>
              Reward Code Not Found
            </h1>
            <p style={{ color: 'var(--ink-700)', maxWidth: '480px', margin: '0 auto 1.5rem' }}>
              {error || 'We could not locate this reward code. Please double-check the code on your card.'}
            </p>
            <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/my-rewards" className="btn-primary">
                Find My Rewards
              </Link>
              <Link to="/shop" className="btn-outline">
                Browse Store
              </Link>
            </div>
          </div>
        ) : (
          <div
            style={{
              borderRadius: '28px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-warm)',
              boxShadow: 'var(--shadow-soft)',
              overflow: 'hidden',
            }}
          >
            {/* Top Forest Header */}
            <div
              style={{
                background: 'linear-gradient(135deg, #0e2c1d 0%, #143d29 100%)',
                color: '#fbf7ee',
                padding: '2.25rem 2rem',
                textAlign: 'center',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.32rem 0.9rem',
                  borderRadius: '999px',
                  background: 'rgba(229, 169, 59, 0.2)',
                  border: '1px solid rgba(246, 223, 173, 0.45)',
                  color: '#f6dfad',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                }}
              >
                <Gift size={14} /> Pure देसी Exclusive Reward
              </span>

              <h1
                className="font-serif"
                style={{
                  fontSize: 'clamp(1.9rem, 4vw, 2.85rem)',
                  margin: '0.85rem 0 0.6rem',
                  lineHeight: 1.15,
                  color: '#fffdf8',
                }}
              >
                {program?.qrLandingConfig?.headline ||
                  `Thank you for choosing Pure Desi. Enjoy ₹${reward.discountAmount} OFF on your next purchase.`}
              </h1>

              <p style={{ color: '#d7cdb8', maxWidth: '600px', margin: '0 auto', fontSize: '0.96rem' }}>
                {program?.qrLandingConfig?.subheadline ||
                  'Crafted at dawn using Vedic Bilona churning — apply this reward code at checkout on your next order.'}
              </p>
            </div>

            {/* Body */}
            <div style={{ padding: '2rem' }}>
              {/* Status Banner */}
              <div
                style={{
                  padding: '0.8rem 1.1rem',
                  borderRadius: '14px',
                  background: statusMeta.bg,
                  color: statusMeta.color,
                  border: `1px solid ${statusMeta.border}`,
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.6rem',
                  marginBottom: '1.6rem',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                }}
              >
                <span>Status: {statusMeta.label}</span>
                {reward.isRedeemable && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Clock size={15} /> {reward.daysRemaining} day(s) remaining
                  </span>
                )}
              </div>

              {!reward.isRedeemable && (
                <div
                  style={{
                    padding: '0.9rem 1.1rem',
                    borderRadius: '14px',
                    background: 'var(--bg-ivory)',
                    border: '1px solid var(--border-warm)',
                    color: 'var(--ink-700)',
                    fontSize: '0.9rem',
                    marginBottom: '1.6rem',
                  }}
                >
                  {reward.status === 'redeemed' &&
                    'This one-time reward coupon has already been redeemed on an order. Thank you for continuing your Pure Desi journey!'}
                  {reward.status === 'expired' &&
                    'This reward coupon has passed its expiry date and can no longer be redeemed.'}
                  {(reward.status === 'disabled' || reward.status === 'cancelled') &&
                    'This reward coupon is currently inactive.'}
                  {reward.status === 'reserved' &&
                    'This reward coupon is currently held in an active checkout session.'}
                </div>
              )}

              {/* Main Card + QR Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 270px), 1fr))',
                  gap: '1.5rem',
                  alignItems: 'center',
                  marginBottom: '1.8rem',
                }}
              >
                <div
                  style={{
                    padding: '1.5rem',
                    borderRadius: '20px',
                    background: 'var(--bg-parchment)',
                    border: '1.5px solid #c88a1e',
                  }}
                >
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--gold-600)', textTransform: 'uppercase' }}>
                    Your Reward Coupon Code
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      marginTop: '0.5rem',
                      padding: '0.75rem 1rem',
                      borderRadius: '14px',
                      background: '#fffdf8',
                      border: '1.5px dashed #c88a1e',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '1.55rem',
                        fontWeight: 800,
                        letterSpacing: '0.1em',
                        color: 'var(--forest-800)',
                      }}
                    >
                      {reward.couponCode}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="btn-outline"
                      style={{ padding: '0.45rem 0.9rem', fontSize: '0.8rem' }}
                    >
                      {copied ? <Check size={15} /> : <Copy size={15} />}
                      {copied ? 'Copied!' : 'Copy'}
                    </button>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '0.75rem',
                      marginTop: '1.1rem',
                      fontSize: '0.85rem',
                    }}
                  >
                    <div>
                      <div style={{ color: 'var(--ink-500)', fontSize: '0.74rem' }}>Reward Value</div>
                      <strong style={{ color: 'var(--forest-800)', fontSize: '1.05rem' }}>
                        ₹{reward.discountAmount} OFF
                      </strong>
                    </div>
                    <div>
                      <div style={{ color: 'var(--ink-500)', fontSize: '0.74rem' }}>Minimum Order</div>
                      <strong style={{ color: 'var(--forest-800)', fontSize: '1.05rem' }}>
                        ₹{reward.minOrderAmount}
                      </strong>
                    </div>
                    <div>
                      <div style={{ color: 'var(--ink-500)', fontSize: '0.74rem' }}>Valid Until</div>
                      <strong>
                        {reward.expiresAt
                          ? new Date(reward.expiresAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '—'}
                      </strong>
                    </div>
                    <div>
                      <div style={{ color: 'var(--ink-500)', fontSize: '0.74rem' }}>Usage Rule</div>
                      <strong>One-time use</strong>
                    </div>
                  </div>
                </div>

                {/* Scannable QR Box */}
                <div
                  style={{
                    padding: '1.35rem',
                    borderRadius: '20px',
                    background: 'var(--bg-ivory)',
                    border: '1px solid var(--border-warm)',
                    textAlign: 'center',
                  }}
                >
                  <img
                    src={api.getRewardQrUrl(reward.couponCode)}
                    alt={`QR Code for ${reward.couponCode}`}
                    style={{
                      width: '168px',
                      height: '168px',
                      margin: '0 auto',
                      borderRadius: '14px',
                      background: '#ffffff',
                      padding: '8px',
                      border: '1px solid var(--border-warm)',
                    }}
                  />
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--forest-800)', marginTop: '0.65rem' }}>
                    Scan to Re-open Reward Page
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-500)', marginTop: '0.2rem' }}>
                    Coupon is applied only when you confirm at checkout.
                  </div>
                </div>
              </div>

              {/* Redemption Instructions */}
              <div
                style={{
                  padding: '1.25rem',
                  borderRadius: '18px',
                  background: 'var(--bg-ivory)',
                  border: '1px solid var(--border-warm)',
                  marginBottom: '1.6rem',
                }}
              >
                <div style={{ fontWeight: 700, color: 'var(--forest-800)', marginBottom: '0.6rem' }}>
                  How to Redeem
                </div>
                <div style={{ display: 'grid', gap: '0.45rem' }}>
                  {(program?.qrLandingConfig?.instructions || [
                    `Add Pure Desi products worth ₹${reward.minOrderAmount} or more to your cart.`,
                    `Enter code ${reward.couponCode} in the coupon box on the Checkout page and click Apply.`,
                    `Your ₹${reward.discountAmount} discount will be deducted automatically before payment.`,
                  ]).map((line, i) => (
                    <div
                      key={i}
                      style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.88rem', color: 'var(--ink-700)' }}
                    >
                      <CheckCircle2 size={16} color="#143d29" style={{ flexShrink: 0, marginTop: '3px' }} />
                      <span>{line}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* CTAs */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.9rem', justifyContent: 'center' }}>
                <button type="button" onClick={handleShopNow} className="btn-primary">
                  <ShoppingBag size={17} />
                  {reward.isRedeemable ? `Shop Again & Use ${reward.couponCode}` : 'Shop Pure देसी Ghee'}
                  <ArrowRight size={16} />
                </button>
                <Link to="/my-rewards" className="btn-outline">
                  <ShieldCheck size={16} /> View My Rewards Account
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
