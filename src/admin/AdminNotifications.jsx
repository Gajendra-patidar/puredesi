import { useState, useEffect, useCallback } from 'react';
import { Bell, BellRing, Send, CheckCircle2, AlertTriangle, Megaphone, RefreshCw } from 'lucide-react';
import { api } from '../api/client';
import { cardBox, inputStyle, labelStyle, STATUS_COLORS } from './adminStyles';
import {
  getSavedFcmToken,
  playOrderAlertChime,
  requestFcmToken,
  setSavedFcmToken,
} from '../firebase/firebaseApp';

export default function AdminNotifications({ notify }) {
  const [statusData, setStatusData] = useState(null);
  const [vapidKey, setVapidKey] = useState('');
  const [deviceToken, setDeviceToken] = useState(getSavedFcmToken());
  const [busy, setBusy] = useState(false);
  const [broadcast, setBroadcast] = useState({
    title: 'Fresh Dawn A2 Bilona Batch Ready!',
    body: 'Order pure grass-fed A2 Gir Cow Bilona Ghee today for same-day Shiprocket dispatch.',
    link: '/shop',
    audience: 'customer',
  });

  const loadStatus = useCallback(async () => {
    try {
      const [st, cfg] = await Promise.all([
        api.getNotificationStatus(),
        api.getNotificationConfig(),
      ]);
      setStatusData(st);
      if (cfg?.vapidKey) setVapidKey(cfg.vapidKey);
    } catch (err) {
      notify(err.message, true);
    }
  }, [notify]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleEnableDevice = async () => {
    setBusy(true);
    try {
      const token = await requestFcmToken(vapidKey);
      await api.registerFcmToken({
        token,
        role: 'admin',
        deviceLabel: `Admin (${navigator.platform || 'Web'})`,
      });
      setDeviceToken(token);
      playOrderAlertChime();
      notify('Order push alerts enabled on this device!');
      await loadStatus();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusy(false);
    }
  };

  const handleDisableDevice = async () => {
    if (!deviceToken) return;
    setBusy(true);
    try {
      await api.unregisterFcmToken(deviceToken);
      setSavedFcmToken('');
      setDeviceToken('');
      notify('This device has been unsubscribed from admin alerts');
      await loadStatus();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusy(false);
    }
  };

  const handleSendTest = async () => {
    setBusy(true);
    try {
      const res = await api.sendTestNotification(deviceToken);
      playOrderAlertChime();
      const log = res?.log;
      if (log?.status === 'sent') {
        notify(`Test push sent to ${log.sentCount} admin device(s)!`);
      } else if (log?.status === 'logged_only') {
        notify('Logged in DB â€” upload Firebase service account JSON on server to deliver device pushes.', true);
      } else if (log?.status === 'no_targets') {
        notify('No admin devices registered yet. Click "Enable Order Alerts" first.', true);
      } else {
        notify(log?.errorMessage || 'Test notification finished with errors', true);
      }
      await loadStatus();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusy(false);
    }
  };

  const handleBroadcast = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.broadcastNotification(broadcast);
      const log = res?.log;
      notify(
        log?.status === 'sent'
          ? `Broadcast sent to ${log.sentCount} device(s)`
          : `Broadcast recorded (${log?.status || 'done'})`
      );
      await loadStatus();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusy(false);
    }
  };

  const permState = typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported';

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      {/* Status & Device Enrollment */}
      <div style={cardBox}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <BellRing size={22} color="#5c111e" />
            <div>
              <h3 style={{ margin: 0, color: 'var(--forest-800)' }}>
                Firebase Incoming Order Push Alerts
              </h3>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)' }}>
                Project: <code>{statusData?.projectId || 'puredesi-19946'}</code> â€¢ Permission: <strong>{permState}</strong>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button type="button" onClick={handleEnableDevice} disabled={busy} className="btn-primary">
              <Bell size={15} /> {deviceToken ? 'Re-Sync This Device' : 'Enable Order Alerts on This Device'}
            </button>
            {deviceToken && (
              <button type="button" onClick={handleDisableDevice} disabled={busy} className="btn-outline">
                Unsubscribe
              </button>
            )}
            <button type="button" onClick={handleSendTest} disabled={busy} className="btn-outline">
              <Send size={15} /> Send Test Alert
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.85rem' }}>
          <div style={{ padding: '0.85rem 1rem', borderRadius: '14px', background: 'var(--bg-ivory)', border: '1px solid var(--border-warm)' }}>
            <div style={{ fontSize: '0.74rem', color: 'var(--ink-500)', fontWeight: 700 }}>SERVER FCM CREDENTIALS</div>
            <div style={{ marginTop: '0.3rem', display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, color: statusData?.serverConfigured ? '#0f5132' : '#856404' }}>
              {statusData?.serverConfigured ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
              {statusData?.serverConfigured ? 'Service Account Active' : 'Needs Service Account JSON'}
            </div>
          </div>

          <div style={{ padding: '0.85rem 1rem', borderRadius: '14px', background: 'var(--bg-ivory)', border: '1px solid var(--border-warm)' }}>
            <div style={{ fontSize: '0.74rem', color: 'var(--ink-500)', fontWeight: 700 }}>WEB PUSH VAPID KEY</div>
            <div style={{ marginTop: '0.3rem', fontWeight: 700, color: statusData?.vapidConfigured || import.meta.env.VITE_FIREBASE_VAPID_KEY ? '#0f5132' : '#856404' }}>
              {statusData?.vapidConfigured || import.meta.env.VITE_FIREBASE_VAPID_KEY ? 'Configured' : 'Set FIREBASE_VAPID_KEY in .env'}
            </div>
          </div>

          <div style={{ padding: '0.85rem 1rem', borderRadius: '14px', background: 'var(--bg-ivory)', border: '1px solid var(--border-warm)' }}>
            <div style={{ fontSize: '0.74rem', color: 'var(--ink-500)', fontWeight: 700 }}>ADMIN DEVICES</div>
            <div style={{ marginTop: '0.3rem', fontSize: '1.2rem', fontWeight: 700, color: 'var(--forest-800)' }}>
              {statusData?.adminDevices ?? 0}
            </div>
          </div>

          <div style={{ padding: '0.85rem 1rem', borderRadius: '14px', background: 'var(--bg-ivory)', border: '1px solid var(--border-warm)' }}>
            <div style={{ fontSize: '0.74rem', color: 'var(--ink-500)', fontWeight: 700 }}>CUSTOMER ORDER DEVICES</div>
            <div style={{ marginTop: '0.3rem', fontSize: '1.2rem', fontWeight: 700, color: 'var(--forest-800)' }}>
              {statusData?.customerDevices ?? 0}
            </div>
          </div>
        </div>
      </div>

      {/* Broadcast Form */}
      <form onSubmit={handleBroadcast} style={cardBox}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.9rem' }}>
          <Megaphone size={18} color="#b07314" />
          <h3 style={{ margin: 0, color: 'var(--forest-800)' }}>Send Custom Push Broadcast</h3>
        </div>
        <div style={{ display: 'grid', gap: '0.85rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem' }}>
            <div>
              <label style={labelStyle}>Title</label>
              <input
                required
                value={broadcast.title}
                onChange={(e) => setBroadcast({ ...broadcast, title: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Audience</label>
              <select
                value={broadcast.audience}
                onChange={(e) => setBroadcast({ ...broadcast, audience: e.target.value })}
                style={inputStyle}
              >
                <option value="customer">Customer Devices</option>
                <option value="admin">Admin Devices</option>
                <option value="all">All Subscribed Devices</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>Click Link</label>
              <input
                value={broadcast.link}
                onChange={(e) => setBroadcast({ ...broadcast, link: e.target.value })}
                style={inputStyle}
              />
            </div>
          </div>
          <div>
            <label style={labelStyle}>Message Body</label>
            <input
              required
              value={broadcast.body}
              onChange={(e) => setBroadcast({ ...broadcast, body: e.target.value })}
              style={inputStyle}
            />
          </div>
          <div>
            <button type="submit" disabled={busy} className="btn-primary">
              <Send size={15} /> Send Push Broadcast
            </button>
          </div>
        </div>
      </form>

      {/* Notification Delivery Logs */}
      <div style={cardBox}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.9rem' }}>
          <h3 style={{ margin: 0, color: 'var(--forest-800)' }}>Notification Trigger Feed</h3>
          <button type="button" onClick={loadStatus} className="btn-outline" style={{ padding: '0.4rem 0.8rem', fontSize: '0.78rem' }}>
            <RefreshCw size={13} /> Refresh Logs
          </button>
        </div>

        {(statusData?.recentLogs || []).length === 0 ? (
          <div style={{ color: 'var(--ink-500)', fontSize: '0.88rem' }}>
            No notification triggers recorded yet. Place a test order or click "Send Test Alert".
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '0.65rem' }}>
            {statusData.recentLogs.map((log) => {
              const badge =
                log.status === 'sent'
                  ? STATUS_COLORS.delivered
                  : log.status === 'failed'
                  ? STATUS_COLORS.failed
                  : STATUS_COLORS.pending;
              return (
                <div
                  key={log._id}
                  style={{
                    padding: '0.8rem 1rem',
                    borderRadius: '14px',
                    background: 'var(--bg-ivory)',
                    border: '1px solid var(--border-warm)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    gap: '0.65rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--forest-800)', fontSize: '0.9rem' }}>
                      {log.title}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--ink-700)', marginTop: '0.15rem' }}>
                      {log.body}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--ink-500)', marginTop: '0.25rem' }}>
                      Event: <code>{log.event}</code> â€¢ Audience: {log.audience} â€¢ Targets: {log.targetCount} â€¢ Sent: {log.sentCount}
                      {log.errorMessage ? ` â€¢ ${log.errorMessage}` : ''}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span
                      style={{
                        display: 'inline-block',
                        padding: '0.22rem 0.65rem',
                        borderRadius: '999px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        background: badge.bg,
                        color: badge.text,
                      }}
                    >
                      {log.status}
                    </span>
                    <div style={{ fontSize: '0.72rem', color: 'var(--ink-500)', marginTop: '0.25rem' }}>
                      {log.createdAt ? new Date(log.createdAt).toLocaleString('en-IN') : ''}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
