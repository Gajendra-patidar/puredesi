export const IMAGE_PRESETS = [
  { label: 'A2 Gir Cow Ghee', url: '/images/a2-gir-ghee.jpg' },
  { label: 'Haldi Spiced Ghee', url: '/images/turmeric-ghee.jpg' },
  { label: 'Farm Heritage', url: '/images/farm-heritage.jpg' },
  { label: 'Bilona Churning', url: '/images/real-bilona-churn.jpg' },
  { label: 'Ghee on Roti', url: '/images/ghee-on-roti-hero.jpg' },
];

export const inputStyle = {
  width: '100%',
  padding: '0.68rem 0.9rem',
  borderRadius: '11px',
  border: '1px solid var(--border-warm)',
  background: '#fffdf8',
  color: 'var(--ink-900)',
  fontSize: '0.88rem',
  outline: 'none',
  fontFamily: 'inherit',
};

export const labelStyle = {
  display: 'block',
  fontSize: '0.76rem',
  fontWeight: 700,
  color: 'var(--ink-700)',
  marginBottom: '0.32rem',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
};

export const cardBox = {
  padding: '1.25rem',
  borderRadius: '18px',
  background: 'var(--bg-card)',
  border: '1px solid var(--border-warm)',
  boxShadow: '0 6px 20px -14px rgba(20, 61, 41, 0.16)',
};

export const STATUS_COLORS = {
  placed: { bg: '#f3ead8', text: '#8c5a12' },
  packed: { bg: '#e8eef5', text: '#1e4b7a' },
  shipped: { bg: '#e3efe8', text: '#143d29' },
  in_transit: { bg: '#e3efe8', text: '#143d29' },
  delivered: { bg: '#d4edda', text: '#0f5132' },
  cancelled: { bg: '#fdecec', text: '#9c2b2b' },
  paid: { bg: '#d4edda', text: '#0f5132' },
  pending: { bg: '#fff3cd', text: '#856404' },
  failed: { bg: '#fdecec', text: '#9c2b2b' },
  new: { bg: '#fff3cd', text: '#856404' },
  reviewed: { bg: '#e8eef5', text: '#1e4b7a' },
  resolved: { bg: '#d4edda', text: '#0f5132' },
  active: { bg: '#d4edda', text: '#0f5132' },
  reserved: { bg: '#fff3cd', text: '#856404' },
  redeemed: { bg: '#e8eef5', text: '#1e4b7a' },
  expired: { bg: '#fdecec', text: '#9c2b2b' },
  disabled: { bg: '#f1f1ef', text: '#555' },
  sent: { bg: '#e3efe8', text: '#143d29' },
  read: { bg: '#d4edda', text: '#0f5132' },
  queued: { bg: '#fff3cd', text: '#856404' },
  not_sent: { bg: '#f3ead8', text: '#6e6659' },
  skipped: { bg: '#f1f1ef', text: '#6e6659' },
};
