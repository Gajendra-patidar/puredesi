import { useState } from 'react';
import { motion } from 'framer-motion';
import { MapPin, Phone, Mail, CheckCircle2, Send } from 'lucide-react';
import { api } from '../api/client';
import { useSiteSettings } from '../context/SiteSettingsContext';
import SeoHead from '../components/SeoHead';

export default function ContactPage() {
  const { settings } = useSiteSettings();
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    topic: 'Customer Support',
    message: '',
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await api.submitInquiry(form);
      setSubmitted(true);
    } catch (err) {
      setError(err.message || 'Unable to send your message right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="section-pad"
      style={{ paddingTop: '3rem' }}
    >
      <SeoHead
        title="Contact & Wholesale — Pure Desi Ghee & A2 Cow Ghee"
        description="Connect with Pure Desi for pure desi ghee, desi cow ghee, and A2 cow ghee batch inquiries, wholesale partnerships, and festive gifting."
        path="/contact"
      />
      <div className="container">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 310px), 1fr))',
            gap: '3rem',
            alignItems: 'start',
          }}
        >
          {/* Left Info */}
          <div>
            <span className="eyebrow">Get In Touch</span>
            <h1 className="section-title" style={{ fontSize: 'clamp(2.3rem, 4.2vw, 3.4rem)' }}>
              Connect With Pure देसी
            </h1>
            <p className="section-subtitle" style={{ marginBottom: '2rem' }}>
              Have questions about A2 Bilona Ghee batches, bulk wedding/festive gifting, or wholesale
              partnerships? Write to us anytime.
            </p>

            <div style={{ display: 'grid', gap: '1.1rem' }}>
              {[
                {
                  icon: <MapPin size={20} color="#c88a1e" />,
                  title: settings.contact.gaushalaName,
                  text: settings.contact.address,
                },
                {
                  icon: <Phone size={20} color="#c88a1e" />,
                  title: 'Kitchen Care & Wholesale',
                  text: `${settings.contact.phone} (${settings.contact.hours})`,
                },
                {
                  icon: <Mail size={20} color="#c88a1e" />,
                  title: 'Email Us',
                  text: settings.contact.email,
                },
              ].map((item) => (
                <div
                  key={item.title}
                  style={{
                    display: 'flex',
                    gap: '0.9rem',
                    padding: '1rem 1.2rem',
                    borderRadius: '18px',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-warm)',
                  }}
                >
                  <div style={{ marginTop: '2px' }}>{item.icon}</div>
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--forest-800)' }}>{item.title}</div>
                    <div style={{ fontSize: '0.88rem', color: 'var(--ink-700)' }}>{item.text}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Form */}
          <div
            style={{
              padding: '2rem',
              borderRadius: '26px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-warm)',
              boxShadow: 'var(--shadow-soft)',
            }}
          >
            {submitted ? (
              <motion.div
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                style={{ textAlign: 'center', padding: '2.5rem 1rem' }}
              >
                <CheckCircle2 size={50} color="#143d29" style={{ margin: '0 auto 1rem' }} />
                <h3 style={{ fontSize: '1.75rem', margin: '0 0 0.5rem', color: 'var(--forest-800)' }}>
                  Namaste! Message Received
                </h3>
                <p style={{ color: 'var(--ink-700)', fontSize: '0.94rem', marginBottom: '1.5rem' }}>
                  Our farm team will get back to you within 24 hours.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setForm({ name: '', email: '', topic: 'Customer Support', message: '' });
                  }}
                  className="btn-outline"
                >
                  Send Another Message
                </button>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '1rem' }}>
                <h2 style={{ margin: '0 0 0.2rem', fontSize: '1.75rem', color: 'var(--forest-800)' }}>
                  Send a Note
                </h2>
                <div>
                  <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Aarav Patel"
                    style={{
                      width: '100%',
                      padding: '0.75rem 1rem',
                      borderRadius: '12px',
                      border: '1px solid var(--border-warm)',
                      background: 'var(--bg-ivory)',
                      fontSize: '0.92rem',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="you@example.com"
                    style={{
                      width: '100%',
                      padding: '0.75rem 1rem',
                      borderRadius: '12px',
                      border: '1px solid var(--border-warm)',
                      background: 'var(--bg-ivory)',
                      fontSize: '0.92rem',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Inquiry Type
                  </label>
                  <select
                    value={form.topic}
                    onChange={(e) => setForm({ ...form, topic: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.75rem 1rem',
                      borderRadius: '12px',
                      border: '1px solid var(--border-warm)',
                      background: 'var(--bg-ivory)',
                      fontSize: '0.92rem',
                    }}
                  >
                    <option>Customer Support</option>
                    <option>Batch &amp; Purity Inquiry</option>
                    <option>Festive &amp; Corporate Gifting</option>
                    <option>Wholesale / Retail Partnership</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Message
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder="Tell us how we can help..."
                    style={{
                      width: '100%',
                      padding: '0.75rem 1rem',
                      borderRadius: '12px',
                      border: '1px solid var(--border-warm)',
                      background: 'var(--bg-ivory)',
                      fontSize: '0.92rem',
                      resize: 'vertical',
                    }}
                  />
                </div>

                {error && (
                  <div
                    style={{
                      padding: '0.75rem 1rem',
                      borderRadius: '12px',
                      background: '#fdecec',
                      color: '#9c2b2b',
                      fontSize: '0.86rem',
                      fontWeight: 600,
                    }}
                  >
                    {error}
                  </div>
                )}

                <button type="submit" disabled={submitting} className="btn-primary">
                  <Send size={16} /> {submitting ? 'Sending...' : 'Send Message'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
