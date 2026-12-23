import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Gift, ArrowRight, CheckCircle2, Sparkles, RotateCw } from 'lucide-react';
import { api } from '../api/client';

export default function LoyaltyRewardSection() {
  const [config, setConfig] = useState({
    isEnabled: true,
    cycleSize: 5,
    rewardAmount: 159,
    minOrderAmount: 999,
    couponValidityDays: 9,
  });
  const [hovered, setHovered] = useState(false);
  const [clickedFlipped, setClickedFlipped] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getRewardsConfig()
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

  const rewardAmt = Math.round(Number(config.rewardAmount || 159));
  const minAmt = Math.round(Number(config.minOrderAmount || 999));
  const validity = Math.round(Number(config.couponValidityDays || 9));
  const cycleSize = Math.round(Number(config.cycleSize || 5));
  const isFlipped = hovered !== clickedFlipped;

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
              <span style={{ color: 'var(--gold-600)' }}>₹{rewardAmt} OFF</span> on your next
              purchase.
            </h2>
            <p className="section-subtitle" style={{ marginBottom: '1.5rem' }}>
              Crafted at dawn using Vedic Bilona churning — complete {cycleSize} orders and unlock
              a golden ₹{rewardAmt} OFF reward for your kitchen.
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
                <div
                  className="font-serif"
                  style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--forest-800)' }}
                >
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
                <div
                  className="font-serif"
                  style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--forest-800)' }}
                >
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
                <div
                  className="font-serif"
                  style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--forest-800)' }}
                >
                  {validity} Days
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-500)' }}>Coupon Validity</div>
              </div>
            </div>

            {/* How to Redeem */}
            <div
              style={{
                padding: '1.15rem 1.3rem',
                borderRadius: '20px',
                background: '#fffdf8',
                border: '1px solid var(--border-warm)',
                marginBottom: '1.5rem',
                display: 'grid',
                gap: '0.6rem',
              }}
            >
              <div style={{ fontWeight: 700, color: 'var(--forest-800)', fontSize: '0.92rem' }}>
                How to Redeem Your Loyalty Card
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.55rem',
                  fontSize: '0.84rem',
                  color: 'var(--ink-700)',
                }}
              >
                <CheckCircle2 size={16} color="var(--forest-700)" /> Add Pure Desi A2 Ghee worth ₹
                {minAmt}+ to your basket.
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.55rem',
                  fontSize: '0.84rem',
                  color: 'var(--ink-700)',
                }}
              >
                <CheckCircle2 size={16} color="var(--forest-700)" /> Scan the QR on your parcel
                card or visit My Rewards to copy your unique code.
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.55rem',
                  fontSize: '0.84rem',
                  color: 'var(--ink-700)',
                }}
              >
                <CheckCircle2 size={16} color="var(--forest-700)" /> Apply the code at checkout to
                get instant ₹{rewardAmt} OFF.
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
              <Link to="/shop" className="btn-primary">
                <Gift size={16} /> Shop Again <ArrowRight size={15} />
              </Link>
              <Link to="/my-rewards" className="btn-outline">
                <Sparkles size={16} /> Open My Rewards
              </Link>
            </div>
          </div>

          {/* Right Interactive 3D Flip Loyalty Card */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem' }}>
            <div
              role="button"
              tabIndex={0}
              aria-label={isFlipped ? 'Loyalty card back (click or hover to view front)' : 'Loyalty card front (click or hover to flip)'}
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={() => {
                setHovered(false);
                setClickedFlipped(false);
              }}
              onClick={() => setClickedFlipped((prev) => !prev)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setClickedFlipped((prev) => !prev);
                }
              }}
              style={{
                width: '100%',
                maxWidth: '340px',
                aspectRatio: '3 / 4',
                perspective: '1200px',
                cursor: 'pointer',
                userSelect: 'none',
              }}
            >
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  height: '100%',
                  transformStyle: 'preserve-3d',
                  transition: 'transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
                  transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                }}
              >
                {/* Front Side */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    borderRadius: '22px',
                    overflow: 'hidden',
                    boxShadow: '0 24px 54px -16px rgba(14, 44, 29, 0.28)',
                    border: '1px solid rgba(200, 138, 30, 0.35)',
                    background: '#143d29',
                  }}
                >
                  <img
                    src="/images/loyalty-card-front.jpg"
                    alt="Pure Desi Loyalty Card Front — Thank You"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block',
                    }}
                  />
                </div>

                {/* Back Side */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                    borderRadius: '22px',
                    overflow: 'hidden',
                    boxShadow: '0 24px 54px -16px rgba(14, 44, 29, 0.28)',
                    border: '1px solid rgba(200, 138, 30, 0.35)',
                    background: '#fbf7ee',
                  }}
                >
                  <img
                    src="/images/loyalty-card-back.jpg"
                    alt="Pure Desi Loyalty Card Back — Scan QR Code & Unlock Rewards"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block',
                    }}
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setClickedFlipped((prev) => !prev)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.35rem 0.85rem',
                borderRadius: '999px',
                border: '1px solid var(--border-warm)',
                background: '#fffdf8',
                color: 'var(--ink-700)',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <RotateCw size={13} />
              {isFlipped ? 'Showing Back • Hover or Click to Flip' : 'Hover or Click Card to Flip'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
