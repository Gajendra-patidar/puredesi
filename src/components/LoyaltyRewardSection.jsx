import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Gift, QrCode, ArrowRight, CheckCircle2, Sparkles, Clock, ShoppingBag } from 'lucide-react';
import { api } from '../api/client';

export default function LoyaltyRewardSection() {
  const [config, setConfig] = useState({
    isEnabled: true,
    rewardAmount: 100,
    minOrderAmount: 999,
    validityDays: 90,
    qrLandingConfig: {
      headline: 'Thank you for choosing Pure Desi. Enjoy ₹100 OFF on your next purchase.',
      subheadline:
        'Every delivered first order includes a physical Pure Desi Loyalty Card inside your parcel with a unique reward code & scannable QR.',
      ctaText: 'Shop Again',
    },
  });

  useEffect(() => {
    let active = true;
    api
      .getLoyaltyPublicConfig()
      .then((data) => {
        if (active && data && typeof data === 'object') {
          setConfig((prev) => ({ ...prev, ...data }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (config.isEnabled === false) {
    return null;
  }

  const rewardAmt = Number(config.rewardAmount || 100);
  const minAmt = Number(config.minOrderAmount || 999);
  const validity = Number(config.validityDays || 90);

  return (
    <section
      className="section-pad"
      style={{
        background: 'linear-gradient(180deg, var(--bg-parchment) 0%, var(--bg-ivory) 100%)',
        borderTop: '1px solid var(--border-warm)',
        borderBottom: '1px solid var(--border-warm)',
      }}
    >
      <div className="container">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 330px), 1fr))',
            gap: '2.5rem',
            alignItems: 'center',
          }}
        >
          {/* Left Copy & Instructions */}
          <div>
            <span className="eyebrow">
              <Gift size={14} /> Pure देसी Loyalty Reward
            </span>
            <h2 className="section-title" style={{ marginTop: '0.6rem' }}>
              Thank you for choosing Pure Desi. Enjoy{' '}
              <span style={{ color: 'var(--gold-600)' }}>₹{rewardAmt} OFF</span> on your next purchase.
            </h2>
            <p className="section-subtitle" style={{ marginBottom: '1.5rem' }}>
              {config.qrLandingConfig?.subheadline ||
                'When your first Pure Desi Bilona Ghee parcel arrives, look inside for your golden loyalty card with your unique reward code & scannable QR.'}
            </p>

            {/* Key Benefits Strip */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: '0.75rem',
                marginBottom: '1.5rem',
              }}
            >
              <div
                style={{
                  padding: '0.9rem',
                  borderRadius: '16px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                <div className="font-serif" style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--forest-800)' }}>
                  ₹{rewardAmt} OFF
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-500)' }}>Repeat Reward</div>
              </div>
              <div
                style={{
                  padding: '0.9rem',
                  borderRadius: '16px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                <div className="font-serif" style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--forest-800)' }}>
                  ₹{minAmt}
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-500)' }}>Min. Order Value</div>
              </div>
              <div
                style={{
                  padding: '0.9rem',
                  borderRadius: '16px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-warm)',
                }}
              >
                <div className="font-serif" style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--forest-800)' }}>
                  {validity} Days
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-500)' }}>Coupon Validity</div>
              </div>
            </div>

            {/* How to Redeem */}
            <div
              style={{
                padding: '1.1rem 1.25rem',
                borderRadius: '18px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-warm)',
                marginBottom: '1.5rem',
                display: 'grid',
                gap: '0.55rem',
              }}
            >
              <div style={{ fontWeight: 700, color: 'var(--forest-800)', fontSize: '0.92rem' }}>
                How to Redeem Your Loyalty Card
              </div>
              {[
                `Add Pure Desi A2 Ghee worth ₹${minAmt}+ to your basket.`,
                'Scan the QR on your parcel card or visit My Rewards to copy your unique code.',
                `Apply the code at checkout to get instant ₹${rewardAmt} OFF.`,
              ].map((stepText, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.5rem',
                    fontSize: '0.86rem',
                    color: 'var(--ink-700)',
                  }}
                >
                  <CheckCircle2 size={16} color="#143d29" style={{ flexShrink: 0, marginTop: '3px' }} />
                  <span>{stepText}</span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem' }}>
              <Link to="/shop" className="btn-primary">
                <ShoppingBag size={16} />
                {config.qrLandingConfig?.ctaText || 'Shop Again'}
                <ArrowRight size={16} />
              </Link>
              <Link to="/my-rewards" className="btn-outline">
                <Sparkles size={16} /> Open My Rewards
              </Link>
            </div>
          </div>

          {/* Right Premium Physical Card Visual */}
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div
              style={{
                width: 'min(440px, 100%)',
                borderRadius: '26px',
                padding: '1.35rem',
                background: 'linear-gradient(145deg, #0e2c1d 0%, #143d29 100%)',
                boxShadow: '0 24px 54px -18px rgba(14, 44, 29, 0.45)',
                color: '#fbf7ee',
              }}
            >
              {/* Inner Ivory Card Preview */}
              <div
                style={{
                  borderRadius: '18px',
                  background: '#fbf7ee',
                  color: '#143d29',
                  padding: '1.45rem',
                  border: '2px solid #c88a1e',
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '1rem',
                  }}
                >
                  <div>
                    <div
                      className="font-serif"
                      style={{
                        fontSize: '1.35rem',
                        fontWeight: 700,
                        letterSpacing: '0.12em',
                        color: '#143d29',
                      }}
                    >
                      PURE DESI
                    </div>
                    <div
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                        color: '#b07314',
                        marginTop: '0.15rem',
                      }}
                    >
                      A Little Gift for Your Next Order
                    </div>
                  </div>
                  <span
                    style={{
                      padding: '0.35rem 0.75rem',
                      borderRadius: '999px',
                      background: '#143d29',
                      color: '#f6dfad',
                      fontWeight: 800,
                      fontSize: '0.92rem',
                    }}
                  >
                    ₹{rewardAmt} OFF
                  </span>
                </div>

                <div
                  style={{
                    marginTop: '1.2rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '1rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.82rem', color: '#433d33', marginBottom: '0.45rem' }}>
                      Thank you for choosing Pure Desi
                    </div>
                    <div
                      style={{
                        display: 'inline-block',
                        padding: '0.45rem 0.85rem',
                        borderRadius: '10px',
                        background: '#ffffff',
                        border: '1.5px dashed #c88a1e',
                      }}
                    >
                      <div style={{ fontSize: '0.62rem', color: '#6e6659', textTransform: 'uppercase' }}>
                        Unique Parcel Code Example
                      </div>
                      <div
                        style={{
                          fontSize: '1.15rem',
                          fontWeight: 800,
                          letterSpacing: '0.12em',
                          color: '#143d29',
                        }}
                      >
                        PD-XXXXX
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      textAlign: 'center',
                      padding: '0.55rem',
                      borderRadius: '12px',
                      background: '#ffffff',
                      border: '1px solid var(--border-warm)',
                    }}
                  >
                    <QrCode size={58} color="#143d29" strokeWidth={1.6} />
                    <div style={{ fontSize: '0.62rem', fontWeight: 700, color: '#143d29', marginTop: '0.2rem' }}>
                      Scan QR to Shop
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    marginTop: '1.1rem',
                    paddingTop: '0.75rem',
                    borderTop: '1px solid #e4d8c1',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '0.72rem',
                    color: '#6e6659',
                    flexWrap: 'wrap',
                    gap: '0.4rem',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Clock size={12} color="#b07314" /> Valid {validity} days • Min order ₹{minAmt}
                  </span>
                  <strong style={{ color: '#143d29' }}>pure-desi.com</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
