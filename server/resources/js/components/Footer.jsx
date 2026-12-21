import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, CheckCircle2 } from 'lucide-react';
import { api } from '../api/client';
import { useSiteSettings } from '../context/SiteSettingsContext';

export default function Footer() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const { settings } = useSiteSettings();

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    try {
      await api.subscribeNewsletter(email.trim(), 'footer');
    } catch {
      // Allow graceful confirmation if offline
    }
    setSubscribed(true);
    setEmail('');
  };

  return (
    <footer
      style={{
        background: 'var(--forest-900)',
        color: '#f3ead8',
        padding: '4.5rem 0 2rem',
        marginTop: '3rem',
      }}
    >
      <div className="container">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '2.5rem',
            paddingBottom: '3rem',
            borderBottom: '1px solid rgba(246, 223, 173, 0.16)',
          }}
        >
          {/* Brand Column with Exact Logo */}
          <div>
            <div
              style={{
                display: 'inline-block',
                background: '#fbf7ee',
                padding: '0.5rem 1rem',
                borderRadius: '16px',
                marginBottom: '1rem',
              }}
            >
              <img
                src={settings.media?.logo || '/logo.png'}
                alt="Pure देसी"
                style={{ height: '56px', width: 'auto', objectFit: 'contain' }}
              />
            </div>
            <p style={{ fontSize: '0.9rem', color: '#d7cdb8', lineHeight: 1.65, maxWidth: '300px' }}>
              {settings.footer.tagline}
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h4 style={{ fontSize: '1.25rem', margin: '0 0 1rem', color: '#f6dfad' }}>
              Explore Pure देसी
            </h4>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.6rem' }}>
              <li><Link to="/shop" style={{ color: '#e5dcc8', fontSize: '0.9rem' }}>Shop All Ghee</Link></li>
              <li><Link to="/our-story" style={{ color: '#e5dcc8', fontSize: '0.9rem' }}>The Vedic Bilona Process</Link></li>
              <li><Link to="/recipes" style={{ color: '#e5dcc8', fontSize: '0.9rem' }}>Ayurvedic Ghee Rituals</Link></li>
              <li><Link to="/blog" style={{ color: '#e5dcc8', fontSize: '0.9rem' }}>Pure देसी Blog</Link></li>
              <li><Link to="/lab-reports" style={{ color: '#e5dcc8', fontSize: '0.9rem' }}>Batch Lab Reports</Link></li>
              <li><Link to="/reviews" style={{ color: '#e5dcc8', fontSize: '0.9rem' }}>Customer Reviews</Link></li>
              <li><Link to="/my-rewards" style={{ color: '#e5dcc8', fontSize: '0.9rem' }}>5-Step Loyalty Rewards</Link></li>
              <li><Link to="/contact" style={{ color: '#e5dcc8', fontSize: '0.9rem' }}>Bulk &amp; Wholesale Gifting</Link></li>
            </ul>
          </div>

          {/* Farm Contact */}
          <div>
            <h4 style={{ fontSize: '1.25rem', margin: '0 0 1rem', color: '#f6dfad' }}>
              Farm & Kitchen Care
            </h4>
            <div style={{ display: 'grid', gap: '0.75rem', fontSize: '0.88rem', color: '#d7cdb8' }}>
              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
                <MapPin size={16} color="#e5a93b" style={{ flexShrink: 0, marginTop: '3px' }} />
                <span>{settings.contact.gaushalaName}, {settings.contact.address}</span>
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                <Phone size={16} color="#e5a93b" />
                <span>{settings.contact.phone} ({settings.contact.hours})</span>
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                <Mail size={16} color="#e5a93b" />
                <span>{settings.contact.email}</span>
              </div>
            </div>
          </div>

          {/* Newsletter */}
          <div>
            <h4 style={{ fontSize: '1.25rem', margin: '0 0 0.7rem', color: '#f6dfad' }}>
              Fresh Batch Alerts
            </h4>
            <p style={{ fontSize: '0.86rem', color: '#d7cdb8', margin: '0 0 1rem' }}>
              Get notified when our seasonal A2 Gir Cow & Lakadong Haldi batches are jarred.
            </p>
            {subscribed ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  color: '#f6dfad',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                }}
              >
                <CheckCircle2 size={18} color="#e5a93b" />
                <span>Welcome to the Pure देसी family!</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} style={{ display: 'flex', gap: '0.45rem' }}>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your email address"
                  style={{
                    flex: 1,
                    padding: '0.68rem 0.9rem',
                    borderRadius: '999px',
                    border: '1px solid rgba(246, 223, 173, 0.3)',
                    background: 'rgba(255,255,255,0.07)',
                    color: '#fff',
                    fontSize: '0.85rem',
                    outline: 'none',
                  }}
                />
                <button
                  type="submit"
                  className="btn-gold"
                  style={{ padding: '0.68rem 1.1rem', fontSize: '0.82rem' }}
                >
                  Join
                </button>
              </form>
            )}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            paddingTop: '1.6rem',
            fontSize: '0.82rem',
            color: '#b6ac98',
          }}
        >
          <span>© {new Date().getFullYear()} {settings.brandName} (Pure Desi) Pure Bilona Ghee. All rights reserved.</span>
          <span>{settings.footer.certificationsText}</span>
        </div>
      </div>
    </footer>
  );
}
