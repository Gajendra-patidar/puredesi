import { useState } from 'react';
import { X, Download, Printer } from 'lucide-react';
import { api } from '../api/client';

export function LoyaltyCardVisual({ reward, design = {}, allowCombination = false, validityDays = 90 }) {
  const bg = design.backgroundColor || '#fbf7ee';
  const primary = design.primaryColor || '#143d29';
  const accent = design.accentColor || '#c88a1e';
  const couponCode = reward?.couponCode || 'PD-7K9X2';
  const discount = Number(reward?.discountAmount ?? 100);
  const minOrder = Number(reward?.minOrderAmount ?? 999);
  const expiryStr = reward?.expiresAt
    ? new Date(reward.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : `${validityDays} Days from issue`;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '1.25rem' }}>
      {/* CARD FRONT */}
      <div>
        <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--ink-500)', marginBottom: '0.4rem', textTransform: 'uppercase' }}>
          Card Front ({design.cardWidthMm || 90}mm × {design.cardHeightMm || 54}mm)
        </div>
        <div
          style={{
            background: bg,
            borderRadius: '14px',
            padding: '0.7rem',
            border: '1px solid var(--border-warm)',
            boxShadow: '0 10px 26px -12px rgba(20, 61, 41, 0.22)',
          }}
        >
          <div
            style={{
              border: `1.5px solid ${accent}`,
              borderRadius: '10px',
              padding: '1rem 1.1rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.85rem',
              minHeight: '190px',
            }}
          >
            <div style={{ flex: 1 }}>
              <div className="font-serif" style={{ fontSize: '1.25rem', fontWeight: 700, letterSpacing: '0.12em', color: primary }}>
                {design.brandHeadline || 'PURE DESI'}
              </div>
              <div style={{ fontSize: '0.66rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#b07314', marginTop: '0.15rem' }}>
                {design.frontSubtitle || 'A Little Gift for Your Next Order'}
              </div>
              <div
                style={{
                  display: 'inline-block',
                  marginTop: '0.55rem',
                  padding: '0.28rem 0.72rem',
                  borderRadius: '6px',
                  background: primary,
                  color: '#f6dfad',
                  fontWeight: 800,
                  fontSize: '1.1rem',
                }}
              >
                ₹{discount} OFF
              </div>
              <div style={{ fontSize: '0.75rem', color: '#433d33', marginTop: '0.45rem' }}>
                {design.frontNote || 'Thank you for choosing Pure Desi'}
              </div>
              <div
                style={{
                  marginTop: '0.55rem',
                  display: 'inline-block',
                  background: '#ffffff',
                  border: `1.2px dashed ${accent}`,
                  borderRadius: '6px',
                  padding: '0.32rem 0.6rem',
                }}
              >
                <div style={{ fontSize: '0.56rem', color: '#6e6659', textTransform: 'uppercase' }}>
                  Your Reward Code
                </div>
                <div style={{ fontSize: '0.96rem', fontWeight: 800, letterSpacing: '0.1em', color: primary }}>
                  {couponCode}
                </div>
              </div>
            </div>

            <div style={{ textAlign: 'center', flexShrink: 0 }}>
              {reward?.couponCode ? (
                <img
                  src={api.getRewardQrUrl(reward.couponCode)}
                  alt={`QR ${couponCode}`}
                  style={{ width: '92px', height: '92px', background: '#fff', padding: '4px', borderRadius: '8px', border: '1px solid #e4d8c1' }}
                />
              ) : (
                <div
                  style={{
                    width: '92px',
                    height: '92px',
                    background: '#fff',
                    borderRadius: '8px',
                    border: '1px solid #e4d8c1',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    color: primary,
                  }}
                >
                  QR CODE
                </div>
              )}
              <div style={{ fontSize: '0.62rem', fontWeight: 700, color: primary, marginTop: '0.25rem' }}>
                Scan QR to Shop Again
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CARD BACK */}
      <div>
        <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--ink-500)', marginBottom: '0.4rem', textTransform: 'uppercase' }}>
          Card Back (Terms &amp; Instructions)
        </div>
        <div
          style={{
            background: bg,
            borderRadius: '14px',
            padding: '0.7rem',
            border: '1px solid var(--border-warm)',
            boxShadow: '0 10px 26px -12px rgba(20, 61, 41, 0.22)',
          }}
        >
          <div
            style={{
              border: `1.5px solid ${accent}`,
              borderRadius: '10px',
              padding: '1rem 1.15rem',
              minHeight: '190px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div
                className="font-serif"
                style={{
                  fontSize: '1.05rem',
                  fontWeight: 700,
                  color: primary,
                  borderBottom: `1px solid ${accent}`,
                  paddingBottom: '0.35rem',
                  marginBottom: '0.55rem',
                }}
              >
                How to Redeem Your ₹{discount} Reward
              </div>
              <ul style={{ margin: 0, paddingLeft: '1rem', fontSize: '0.76rem', lineHeight: 1.55, color: '#433d33' }}>
                <li>Minimum order value ₹{minOrder}</li>
                <li>One-time use only on your next Pure Desi order</li>
                <li>Valid for {validityDays} days (Expires: {expiryStr})</li>
                {!allowCombination && <li>Cannot be combined with other coupon offers</li>}
                <li>Scan QR code to shop again or apply <strong>{couponCode}</strong></li>
              </ul>
            </div>

            <div
              style={{
                borderTop: '1px solid #e4d8c1',
                paddingTop: '0.4rem',
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.72rem',
                fontWeight: 700,
                color: primary,
              }}
            >
              <span>Website: {design.websiteLabel || 'pure-desi.com'}</span>
              <span style={{ color: '#b07314' }}>Vedic Bilona A2 Ghee</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoyaltyCardPreviewModal({ reward, settings, onClose, onDownloadPdf }) {
  const [downloading, setDownloading] = useState(false);

  if (!reward) return null;

  const handleDownload = async (printReady) => {
    setDownloading(true);
    try {
      await onDownloadPdf(reward, printReady);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 130,
        background: 'rgba(14, 44, 29, 0.65)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: 'min(780px, 100%)',
          maxHeight: '92vh',
          overflowY: 'auto',
          borderRadius: '22px',
          background: '#fffdf8',
          border: '1px solid var(--border-warm)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.32)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            background: '#143d29',
            color: '#fbf7ee',
            padding: '1rem 1.4rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
          }}
        >
          <div>
            <strong style={{ fontSize: '1.05rem' }}>Physical Loyalty Card Preview</strong>
            <div style={{ fontSize: '0.78rem', color: '#f6dfad' }}>
              {reward.couponCode} • {reward.customerName} ({reward.rewardUid})
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close card preview"
            style={{
              background: 'rgba(255,255,255,0.12)',
              border: 'none',
              color: '#fff',
              borderRadius: '8px',
              padding: '0.4rem',
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '1.4rem', display: 'grid', gap: '1.25rem' }}>
          <LoyaltyCardVisual
            reward={reward}
            design={settings?.cardDesignConfig || {}}
            allowCombination={Boolean(settings?.allowCouponCombination)}
            validityDays={Number(settings?.validityDays || 90)}
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'flex-end' }}>
            <button
              type="button"
              disabled={downloading}
              onClick={() => handleDownload(false)}
              className="btn-outline"
              style={{ padding: '0.55rem 1rem', fontSize: '0.84rem' }}
            >
              <Download size={15} /> Download Single PDF
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={() => handleDownload(true)}
              className="btn-primary"
              style={{ padding: '0.55rem 1.15rem', fontSize: '0.84rem' }}
            >
              <Printer size={15} /> {downloading ? 'Generating PDF...' : 'Download Print-Ready (Bleed & Crop Marks)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
