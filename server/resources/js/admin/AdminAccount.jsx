import { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';
import { cardBox, inputStyle, labelStyle } from './adminStyles';

export default function AdminAccount({ adminUser, notify }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      notify('New passwords do not match', true);
      return;
    }
    setSaving(true);
    try {
      await api.changeAdminPassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify('Admin password updated successfully');
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem', maxWidth: '580px' }}>
      <div style={cardBox}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.6rem' }}>
          <ShieldCheck size={20} color="#5c111e" />
          <h3 style={{ margin: 0, color: 'var(--forest-800)' }}>Signed-In Administrator</h3>
        </div>
        <div style={{ fontSize: '0.9rem', color: 'var(--ink-700)' }}>
          <strong>Name:</strong> {adminUser?.name || 'Pure Desi Admin'}
        </div>
        <div style={{ fontSize: '0.9rem', color: 'var(--ink-700)', marginTop: '0.25rem' }}>
          <strong>Email:</strong> {adminUser?.email || 'admin@puredesi.in'}
        </div>
      </div>

      <form onSubmit={handleSubmit} style={cardBox}>
        <h3 style={{ margin: '0 0 1rem', color: 'var(--forest-800)' }}>Change Admin Password</h3>
        <div style={{ display: 'grid', gap: '0.9rem' }}>
          <div>
            <label style={labelStyle}>Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>New Password (min 6 characters)</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Confirm New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              style={inputStyle}
            />
          </div>
          <button type="submit" disabled={saving} className="btn-primary">
            <KeyRound size={16} /> {saving ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>
    </div>
  );
}
