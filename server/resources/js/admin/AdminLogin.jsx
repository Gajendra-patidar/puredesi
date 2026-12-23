import { useState } from 'react';
import { Lock, ArrowLeft, ShieldCheck } from 'lucide-react';
import { api, setAdminToken } from '../api/client';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { inputStyle, labelStyle } from './adminStyles';

export default function AdminLogin({ onSuccess }) {
  const { settings } = useSiteSettings();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    setSubmitting(true);
    try {
      const res = await api.loginAdmin({ email: email.trim(), password });
      setAdminToken(res.token);
      onSuccess(res.token, res.user);
    } catch (err) {
      setAuthError(
        err.message.includes('Failed to fetch')
          ? 'Backend API is unreachable. Start the Laravel server in /server with: php artisan serve --port=5000'
          : err.message
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(145deg, #0e2c1d 0%, #143d29 52%, #1e5439 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem',
      }}
    >
      <div
        style={{
          width: 'min(440px, 100%)',
          padding: '2.4rem 2.1rem',
          borderRadius: '26px',
          background: '#fbf7ee',
          border: '1px solid rgba(229, 169, 59, 0.35)',
          boxShadow: '0 28px 65px rgba(0, 0, 0, 0.35)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <img
            src={settings.media?.logo || '/logo.png'}
            alt="Pure देसी"
            style={{ height: '54px', width: 'auto', margin: '0 auto 0.9rem' }}
          />
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.3rem 0.8rem',
              borderRadius: '999px',
              background: '#f6e8ea',
              color: '#143d29',
              fontSize: '0.72rem',
              fontWeight: 700,
              letterSpacing: '0.07em',
              textTransform: 'uppercase',
              marginBottom: '0.6rem',
            }}
          >
            <ShieldCheck size={14} /> Restricted Admin Console
          </div>
          <h1 style={{ margin: 0, fontSize: '1.9rem', color: 'var(--forest-800)' }}>
            Pure देसी Admin Sign In
          </h1>
          <p style={{ fontSize: '0.84rem', color: 'var(--ink-500)', margin: '0.35rem 0 0' }}>
            Full Dynamic Control for Storefront, Orders, CMS & Shiprocket
          </p>
        </div>

        <form onSubmit={handleLogin} style={{ display: 'grid', gap: '1rem' }}>
          <div>
            <label style={labelStyle}>Admin Email</label>
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@puredesi.in"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>Password</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin password"
              style={inputStyle}
            />
          </div>

          {authError && (
            <div
              style={{
                padding: '0.7rem 0.9rem',
                borderRadius: '10px',
                background: '#fdecec',
                color: '#9c2b2b',
                fontSize: '0.82rem',
                fontWeight: 600,
              }}
            >
              {authError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary"
            style={{ width: '100%', marginTop: '0.25rem' }}
          >
            <Lock size={16} />
            {submitting ? 'Signing In...' : 'Sign In to Admin Panel'}
          </button>
        </form>

        <div style={{ marginTop: '1.4rem', textAlign: 'center' }}>
          <a
            href="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.82rem',
              color: 'var(--ink-500)',
              fontWeight: 600,
            }}
          >
            <ArrowLeft size={14} /> Return to Storefront
          </a>
        </div>
      </div>
    </div>
  );
}
