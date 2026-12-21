import { useState, useEffect, useCallback } from 'react';
import {
  MessageCircle,
  Settings,
  BarChart3,
  ListChecks,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Send,
  Download,
  RotateCcw,
  XCircle,
  Eye,
  Code2,
  Shield,
  IndianRupee,
  Server,
  ExternalLink,
  Copy,
} from 'lucide-react';
import { api } from '../api/client';
import { cardBox, inputStyle, labelStyle } from './adminStyles';

const LOG_STATUS_COLORS = {
  Pending: { bg: '#fff3cd', text: '#856404' },
  Queued: { bg: '#e8eef5', text: '#1e4b7a' },
  Sent: { bg: '#f6e8ea', text: '#5c111e' },
  Delivered: { bg: '#d4edda', text: '#0f5132' },
  Read: { bg: '#cfe2ff', text: '#084298' },
  Failed: { bg: '#fdecec', text: '#9c2b2b' },
  Cancelled: { bg: '#f1f1f1', text: '#555555' },
};

export default function AdminWhatsApp({ notify }) {
  const [subTab, setSubTab] = useState('dashboard'); // 'dashboard' | 'logs' | 'settings'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [connectionResult, setConnectionResult] = useState(null);

  const [dashboard, setDashboard] = useState(null);
  const [settings, setSettings] = useState(null);
  const [queueDiagnostics, setQueueDiagnostics] = useState(null);

  // Secret input overrides (kept empty unless admin enters a new secret)
  const [secrets, setSecrets] = useState({
    accessToken: '',
    webhookVerifyToken: '',
    appSecret: '',
  });

  // Logs filter & pagination state
  const [logs, setLogs] = useState([]);
  const [logsMeta, setLogsMeta] = useState({ currentPage: 1, lastPage: 1, total: 0 });
  const [logFilters, setLogFilters] = useState({
    search: '',
    status: 'all',
    messageType: 'all',
    dateFrom: '',
    dateTo: '',
    page: 1,
  });
  const [logsLoading, setLogsLoading] = useState(false);
  const [inspectModal, setInspectModal] = useState(null); // { title, content, isJson }

  // Test message modal
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [testForm, setTestForm] = useState({
    phoneNumber: '',
    mode: 'template',
    templateKey: 'first_order_delivered',
    text: 'Pure Desi live WhatsApp Cloud API test message.',
  });
  const [sendingTest, setSendingTest] = useState(false);
  const [testOutcome, setTestOutcome] = useState(null);

  const loadOverviewAndSettings = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, setRes] = await Promise.all([
        api.getAdminWhatsAppDashboard(),
        api.getAdminWhatsAppSettings(),
      ]);
      setDashboard(dashRes);
      setSettings(setRes.settings);
      setQueueDiagnostics(setRes.queueDiagnostics);
    } catch (err) {
      notify(err.message, true);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const res = await api.getAdminWhatsAppLogs({ ...logFilters, perPage: 15 });
      setLogs(Array.isArray(res.data) ? res.data : []);
      setLogsMeta(res.meta || { currentPage: 1, lastPage: 1, total: 0 });
    } catch (err) {
      notify(err.message, true);
    } finally {
      setLogsLoading(false);
    }
  }, [logFilters, notify]);

  useEffect(() => {
    loadOverviewAndSettings();
  }, [loadOverviewAndSettings]);

  useEffect(() => {
    if (subTab === 'logs') {
      loadLogs();
    }
  }, [subTab, loadLogs]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const payload = {
        ...settings,
        ...(secrets.accessToken.trim() ? { accessToken: secrets.accessToken.trim() } : {}),
        ...(secrets.webhookVerifyToken.trim() ? { webhookVerifyToken: secrets.webhookVerifyToken.trim() } : {}),
        ...(secrets.appSecret.trim() ? { appSecret: secrets.appSecret.trim() } : {}),
      };
      const res = await api.updateAdminWhatsAppSettings(payload);
      setSettings(res.settings);
      setSecrets({ accessToken: '', webhookVerifyToken: '', appSecret: '' });
      notify('WhatsApp Integration settings saved securely!');
      loadOverviewAndSettings();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTestingConn(true);
    setConnectionResult(null);
    try {
      const res = await api.testWhatsAppConnection();
      setConnectionResult(res);
      notify(res.message || 'Meta WhatsApp Cloud API connected!');
      loadOverviewAndSettings();
    } catch (err) {
      setConnectionResult({ ok: false, message: err.message });
      notify(err.message, true);
    } finally {
      setTestingConn(false);
    }
  };

  const handleSendTestMessage = async (e) => {
    e.preventDefault();
    setSendingTest(true);
    setTestOutcome(null);
    try {
      const res = await api.sendWhatsAppTestMessage(testForm);
      setTestOutcome({ ok: true, message: res.message, log: res.log });
      notify('Test WhatsApp message sent!');
      if (subTab === 'logs') loadLogs();
      loadOverviewAndSettings();
    } catch (err) {
      setTestOutcome({ ok: false, message: err.message });
      notify(err.message, true);
    } finally {
      setSendingTest(false);
    }
  };

  const handleRetryLog = async (log) => {
    try {
      const res = await api.retryAdminWhatsAppLog(log._id);
      notify(res.message || 'Message re-queued');
      loadLogs();
      loadOverviewAndSettings();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleCancelLog = async (log) => {
    try {
      await api.cancelAdminWhatsAppLog(log._id);
      notify('Pending message cancelled');
      loadLogs();
      loadOverviewAndSettings();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleMarkSent = async (log) => {
    try {
      await api.markAdminWhatsAppLogSent(log._id);
      notify('Marked WhatsApp message as sent!');
      loadLogs();
      loadOverviewAndSettings();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleExportCsv = async () => {
    try {
      const qs = new URLSearchParams();
      Object.entries(logFilters).forEach(([k, v]) => {
        if (k !== 'page' && v && v !== 'all') qs.set(k, String(v));
      });
      await api.downloadAdminBlob(`/admin/whatsapp/logs/export?${qs.toString()}`, 'puredesi-whatsapp-logs.csv');
    } catch (err) {
      notify(err.message, true);
    }
  };

  if (loading && !settings) {
    return <div style={cardBox}>Loading WhatsApp Cloud API Integration...</div>;
  }

  const stats = dashboard?.stats || {};
  const cost = dashboard?.costTracking || {};
  const currency = cost.currency || 'INR';

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      {/* Sub-navigation & Quick Actions */}
      <div
        style={{
          ...cardBox,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.85rem',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {[
            { id: 'dashboard', label: 'WhatsApp Dashboard & Costs', icon: BarChart3 },
            { id: 'logs', label: 'Message Logs', icon: ListChecks },
            { id: 'settings', label: 'Settings > WhatsApp Integration', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.55rem 1rem',
                  borderRadius: '999px',
                  border: active ? '1.5px solid #5c111e' : '1px solid var(--border-warm)',
                  background: active ? '#5c111e' : 'var(--bg-ivory)',
                  color: active ? '#f6dfad' : 'var(--forest-800)',
                  fontWeight: 700,
                  fontSize: '0.83rem',
                }}
              >
                <Icon size={15} /> {tab.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', alignItems: 'center' }}>
          <span
            style={{
              padding: '0.28rem 0.72rem',
              borderRadius: '999px',
              fontSize: '0.74rem',
              fontWeight: 700,
              background: !settings?.enabled
                ? '#fff3cd'
                : settings?.sendingMode === 'manual'
                ? '#f6e8ea'
                : settings?.credentialsConfigured
                ? '#d4edda'
                : '#fff3cd',
              color: !settings?.enabled
                ? '#856404'
                : settings?.sendingMode === 'manual'
                ? '#5c111e'
                : settings?.credentialsConfigured
                ? '#0f5132'
                : '#856404',
            }}
          >
            {!settings?.enabled
              ? 'Integration Disabled'
              : settings?.sendingMode === 'manual'
              ? 'Manual Send Mode (No API Plan Needed)'
              : settings?.credentialsConfigured
              ? `Auto Meta API (${settings.environment})`
              : 'Auto API — Missing Credentials'}
          </span>

          {settings?.sendingMode !== 'manual' && (
            <button
              type="button"
              onClick={() => {
                setTestOutcome(null);
                setTestModalOpen(true);
              }}
              className="btn-gold"
              style={{ padding: '0.48rem 0.9rem', fontSize: '0.8rem' }}
            >
              <Send size={14} /> Send Test Message
            </button>
          )}
        </div>
      </div>

      {/* Pending Manual WhatsApp Queue Banner */}
      {(stats.pendingManualMessages ?? 0) > 0 && (
        <div
          style={{
            ...cardBox,
            background: 'linear-gradient(135deg, #3d0b14 0%, #5c111e 100%)',
            color: '#fbf7ee',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.85rem',
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: '1rem', color: '#f6dfad' }}>
              {stats.pendingManualMessages} Manual WhatsApp {stats.pendingManualMessages === 1 ? 'Message' : 'Messages'} Ready to Send
            </div>
            <div style={{ fontSize: '0.82rem', color: '#e5dcc8' }}>
              Open the Message Logs queue to click &ldquo;Open WhatsApp&rdquo; and send each personalized loyalty update from your WhatsApp account.
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setLogFilters((f) => ({ ...f, status: 'Pending', page: 1 }));
              setSubTab('logs');
            }}
            className="btn-gold"
            style={{ padding: '0.52rem 1.05rem', fontSize: '0.84rem' }}
          >
            <ExternalLink size={15} /> Open Manual Send Queue
          </button>
        </div>
      )}

      {/* TAB 1: DASHBOARD & COST TRACKING */}
      {subTab === 'dashboard' && (
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
              gap: '0.85rem',
            }}
          >
            {[
              { label: 'Total Messages', val: stats.totalMessages ?? 0 },
              { label: 'Queued Messages', val: stats.queuedMessages ?? 0 },
              { label: 'Sent (API Accepted)', val: stats.sentMessages ?? 0 },
              { label: 'Delivered (Webhook)', val: stats.deliveredMessages ?? 0 },
              { label: 'Read Messages', val: stats.readMessages ?? 0 },
              { label: 'Failed Messages', val: stats.failedMessages ?? 0, isError: (stats.failedMessages ?? 0) > 0 },
              { label: 'Loyalty Progress Msgs', val: stats.loyaltyProgressNotifications ?? 0 },
              { label: 'Reward Unlocked Msgs', val: stats.rewardUnlockedNotifications ?? 0 },
              { label: 'Opted-In Customers', val: stats.optedInCustomers ?? 0 },
              { label: 'Opted-Out Customers', val: stats.optedOutCustomers ?? 0 },
              { label: `Est. Monthly Cost (${currency})`, val: `${currency} ${Number(cost.monthlyEstimatedCost || 0).toFixed(2)}` },
            ].map((k) => (
              <div key={k.label} style={cardBox}>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--ink-500)', textTransform: 'uppercase' }}>
                  {k.label}
                </div>
                <div
                  className="font-serif"
                  style={{
                    fontSize: '1.75rem',
                    fontWeight: 700,
                    color: k.isError ? '#9c2b2b' : 'var(--forest-800)',
                    marginTop: '0.25rem',
                  }}
                >
                  {k.val}
                </div>
              </div>
            ))}
          </div>

          {/* Cost Tracking Card */}
          <div style={cardBox}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '0.9rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <IndianRupee size={19} color="#b07314" />
                <h3 style={{ margin: 0, color: 'var(--forest-800)' }}>
                  Estimated Meta Messaging Cost Analytics
                </h3>
              </div>
              <span style={{ fontSize: '0.76rem', fontWeight: 700, padding: '0.25rem 0.65rem', borderRadius: '999px', background: '#fff3cd', color: '#856404' }}>
                Estimated Cost (Not Actual Meta Invoice)
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem', marginBottom: '1rem' }}>
              <div style={{ padding: '0.85rem', borderRadius: '14px', background: 'var(--bg-ivory)', border: '1px solid var(--border-warm)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--ink-500)', fontWeight: 700 }}>MONTHLY ESTIMATE</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--forest-800)' }}>
                  {currency} {Number(cost.monthlyEstimatedCost || 0).toFixed(2)}
                </div>
              </div>
              <div style={{ padding: '0.85rem', borderRadius: '14px', background: 'var(--bg-ivory)', border: '1px solid var(--border-warm)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--ink-500)', fontWeight: 700 }}>COST PER LOYALTY CYCLE</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--forest-800)' }}>
                  {currency} {Number(cost.costPerLoyaltyCycle || 0).toFixed(2)}
                </div>
              </div>
              <div style={{ padding: '0.85rem', borderRadius: '14px', background: 'var(--bg-ivory)', border: '1px solid var(--border-warm)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--ink-500)', fontWeight: 700 }}>COST PER REWARD REDEMPTION</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--forest-800)' }}>
                  {currency} {Number(cost.costPerRewardRedemption || 0).toFixed(2)}
                </div>
              </div>
              <div style={{ padding: '0.85rem', borderRadius: '14px', background: 'var(--bg-ivory)', border: '1px solid var(--border-warm)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--ink-500)', fontWeight: 700 }}>FAILED MESSAGES</div>
                <div style={{ fontSize: '1.3rem', fontWeight: 700, color: '#9c2b2b' }}>
                  {cost.failedMessagesCount ?? 0}
                </div>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-warm)', textAlign: 'left', color: 'var(--ink-500)' }}>
                    <th style={{ padding: '0.5rem' }}>Meta Category</th>
                    <th style={{ padding: '0.5rem' }}>Configured Rate</th>
                    <th style={{ padding: '0.5rem' }}>Monthly Msgs</th>
                    <th style={{ padding: '0.5rem' }}>Monthly Est.</th>
                    <th style={{ padding: '0.5rem' }}>All-Time Msgs</th>
                    <th style={{ padding: '0.5rem' }}>All-Time Est.</th>
                  </tr>
                </thead>
                <tbody>
                  {['marketing', 'utility', 'authentication', 'service'].map((cat) => {
                    const row = cost.byCategory?.[cat] || {};
                    return (
                      <tr key={cat} style={{ borderBottom: '1px solid var(--border-warm)' }}>
                        <td style={{ padding: '0.55rem 0.5rem', fontWeight: 700, textTransform: 'capitalize' }}>{cat}</td>
                        <td style={{ padding: '0.55rem 0.5rem' }}>{currency} {Number(row.configuredRate || 0).toFixed(2)}</td>
                        <td style={{ padding: '0.55rem 0.5rem' }}>{row.monthlyCount ?? 0}</td>
                        <td style={{ padding: '0.55rem 0.5rem' }}>{currency} {Number(row.monthlyEstimatedCost || 0).toFixed(2)}</td>
                        <td style={{ padding: '0.55rem 0.5rem' }}>{row.count ?? 0}</td>
                        <td style={{ padding: '0.55rem 0.5rem' }}>{currency} {Number(row.estimatedCost || 0).toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <p style={{ margin: '0.85rem 0 0', fontSize: '0.78rem', color: 'var(--ink-500)' }}>
              {cost.disclaimer}
            </p>
          </div>

          {/* Queue & Hostinger Diagnostics */}
          {queueDiagnostics && (
            <div style={cardBox}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <Server size={18} color="#5c111e" />
                <h3 style={{ margin: 0, color: 'var(--forest-800)' }}>Queue &amp; Scheduler Health</h3>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', fontSize: '0.85rem', color: 'var(--ink-700)', marginBottom: '0.75rem' }}>
                <span><strong>Connection:</strong> {queueDiagnostics.connection}</span>
                <span><strong>Queue:</strong> {queueDiagnostics.queueName}</span>
                <span><strong>Pending Jobs:</strong> {queueDiagnostics.pendingJobs}</span>
                <span><strong>Failed Jobs:</strong> {queueDiagnostics.failedJobs}</span>
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-500)', display: 'grid', gap: '0.35rem' }}>
                <div><strong>Hostinger Cron (Queue Worker):</strong> <code>{queueDiagnostics.hostingerQueueCron}</code></div>
                <div><strong>Laravel Scheduler Cron:</strong> <code>{queueDiagnostics.cronCommand}</code></div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MESSAGE LOGS */}
      {subTab === 'logs' && (
        <div style={{ display: 'grid', gap: '1rem' }}>
          <div style={{ ...cardBox, display: 'flex', flexWrap: 'wrap', gap: '0.65rem', alignItems: 'center' }}>
            <input
              type="text"
              value={logFilters.search}
              onChange={(e) => setLogFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
              placeholder="Search customer, mobile, order #, Meta ID..."
              style={{ ...inputStyle, flex: '1 1 220px' }}
            />
            <select
              value={logFilters.status}
              onChange={(e) => setLogFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
              style={{ ...inputStyle, width: 'auto' }}
            >
              <option value="all">All Statuses</option>
              {['Pending', 'Queued', 'Sent', 'Delivered', 'Read', 'Failed', 'Cancelled'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              value={logFilters.messageType}
              onChange={(e) => setLogFilters((f) => ({ ...f, messageType: e.target.value, page: 1 }))}
              style={{ ...inputStyle, width: 'auto' }}
            >
              <option value="all">All Types</option>
              <option value="first_order_delivered">First Order Delivered</option>
              <option value="second_order_delivered">Second Order Delivered</option>
              <option value="third_order_delivered">Third Order Delivered</option>
              <option value="fourth_order_delivered">Fourth Order Delivered</option>
              <option value="reward_unlocked">Reward Unlocked</option>
              <option value="inactivity_reminder">Inactivity Reminder</option>
              <option value="expiry_reminder_30d">Expiry Reminder (30d)</option>
              <option value="expiry_reminder_7d">Expiry Reminder (7d)</option>
              <option value="test_message">Test Message</option>
            </select>
            <input
              type="date"
              value={logFilters.dateFrom}
              onChange={(e) => setLogFilters((f) => ({ ...f, dateFrom: e.target.value, page: 1 }))}
              style={{ ...inputStyle, width: 'auto' }}
            />
            <input
              type="date"
              value={logFilters.dateTo}
              onChange={(e) => setLogFilters((f) => ({ ...f, dateTo: e.target.value, page: 1 }))}
              style={{ ...inputStyle, width: 'auto' }}
            />
            <button type="button" onClick={loadLogs} className="btn-outline" style={{ padding: '0.5rem 0.85rem', fontSize: '0.8rem' }}>
              <RefreshCw size={14} /> Refresh
            </button>
            <button type="button" onClick={handleExportCsv} className="btn-primary" style={{ padding: '0.5rem 0.85rem', fontSize: '0.8rem' }}>
              <Download size={14} /> Export CSV
            </button>
          </div>

          <div style={{ ...cardBox, overflowX: 'auto' }}>
            {logsLoading ? (
              <div>Loading WhatsApp message logs...</div>
            ) : logs.length === 0 ? (
              <div style={{ color: 'var(--ink-500)', fontSize: '0.9rem' }}>No WhatsApp message logs match the selected filters.</div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-warm)', textAlign: 'left', color: 'var(--ink-500)' }}>
                    <th style={{ padding: '0.55rem' }}>Customer</th>
                    <th style={{ padding: '0.55rem' }}>Mobile</th>
                    <th style={{ padding: '0.55rem' }}>Order</th>
                    <th style={{ padding: '0.55rem' }}>Type / Template</th>
                    <th style={{ padding: '0.55rem' }}>Status</th>
                    <th style={{ padding: '0.55rem' }}>Meta Message ID</th>
                    <th style={{ padding: '0.55rem' }}>Timestamps</th>
                    <th style={{ padding: '0.55rem' }}>Failure / Retries</th>
                    <th style={{ padding: '0.55rem' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => {
                    const badge = LOG_STATUS_COLORS[log.status] || LOG_STATUS_COLORS.Pending;
                    return (
                      <tr key={log._id} style={{ borderBottom: '1px solid var(--border-warm)', verticalAlign: 'top' }}>
                        <td style={{ padding: '0.6rem 0.55rem' }}>
                          <strong>{log.customerName || '—'}</strong>
                          <div style={{ fontSize: '0.72rem', color: 'var(--ink-500)' }}>{log.customerEmail || ''}</div>
                        </td>
                        <td style={{ padding: '0.6rem 0.55rem' }}>{log.phoneNumber}</td>
                        <td style={{ padding: '0.6rem 0.55rem' }}>{log.orderNumber || '—'}</td>
                        <td style={{ padding: '0.6rem 0.55rem' }}>
                          <div style={{ fontWeight: 700 }}>{log.messageType}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--ink-500)' }}>
                            {log.templateName || 'text'} ({log.templateLanguage}) • {log.templateCategory}
                          </div>
                        </td>
                        <td style={{ padding: '0.6rem 0.55rem' }}>
                          <span style={{ padding: '0.18rem 0.55rem', borderRadius: '999px', fontWeight: 700, fontSize: '0.72rem', background: badge.bg, color: badge.text }}>
                            {log.status}
                          </span>
                        </td>
                        <td style={{ padding: '0.6rem 0.55rem', maxWidth: '150px', wordBreak: 'break-all' }}>
                          <code style={{ fontSize: '0.72rem' }}>{log.metaMessageId || '—'}</code>
                        </td>
                        <td style={{ padding: '0.6rem 0.55rem', fontSize: '0.72rem', color: 'var(--ink-700)' }}>
                          <div>Created: {log.createdAt ? new Date(log.createdAt).toLocaleString('en-IN') : '—'}</div>
                          {log.sentAt && <div>Sent: {new Date(log.sentAt).toLocaleString('en-IN')}</div>}
                          {log.deliveredAt && <div>Delivered: {new Date(log.deliveredAt).toLocaleString('en-IN')}</div>}
                          {log.readAt && <div>Read: {new Date(log.readAt).toLocaleString('en-IN')}</div>}
                        </td>
                        <td style={{ padding: '0.6rem 0.55rem', maxWidth: '200px' }}>
                          <div>Retries: {log.retryCount}</div>
                          {log.errorMessage && (
                            <div style={{ fontSize: '0.72rem', color: '#9c2b2b' }}>
                              {log.errorCode ? `[${log.errorCode}] ` : ''}
                              {log.errorMessage}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '0.6rem 0.55rem' }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                            {log.waMeUrl && (log.status === 'Pending' || log.status === 'Queued' || log.status === 'Failed') && (
                              <a
                                href={log.waMeUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="btn-primary"
                                style={{ padding: '0.28rem 0.55rem', fontSize: '0.72rem' }}
                              >
                                <ExternalLink size={12} /> Open WhatsApp
                              </a>
                            )}
                            {log.renderedPreview && (
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(log.renderedPreview);
                                  notify('WhatsApp message copied!');
                                }}
                                className="btn-outline"
                                style={{ padding: '0.28rem 0.5rem', fontSize: '0.72rem' }}
                              >
                                <Copy size={12} /> Copy
                              </button>
                            )}
                            {(log.status === 'Pending' || log.status === 'Queued') && (
                              <button
                                type="button"
                                onClick={() => handleMarkSent(log)}
                                className="btn-gold"
                                style={{ padding: '0.28rem 0.55rem', fontSize: '0.72rem' }}
                              >
                                <CheckCircle2 size={12} /> Mark Sent
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setInspectModal({
                                  title: `Rendered Message (#${log._id})`,
                                  content: log.renderedPreview || 'No rendered preview stored.',
                                  isJson: false,
                                })
                              }
                              title="View Message"
                              className="btn-outline"
                              style={{ padding: '0.28rem 0.5rem', fontSize: '0.72rem' }}
                            >
                              <Eye size={12} /> Msg
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setInspectModal({
                                  title: `Meta API Payload (#${log._id})`,
                                  content: JSON.stringify(log.messagePayload || {}, null, 2),
                                  isJson: true,
                                })
                              }
                              title="View Payload"
                              className="btn-outline"
                              style={{ padding: '0.28rem 0.5rem', fontSize: '0.72rem' }}
                            >
                              <Code2 size={12} /> JSON
                            </button>
                            {log.status === 'Failed' && settings?.sendingMode === 'auto_api' && (
                              <button
                                type="button"
                                onClick={() => handleRetryLog(log)}
                                className="btn-gold"
                                style={{ padding: '0.28rem 0.5rem', fontSize: '0.72rem' }}
                              >
                                <RotateCcw size={12} /> Retry
                              </button>
                            )}
                            {(log.status === 'Pending' || log.status === 'Queued') && (
                              <button
                                type="button"
                                onClick={() => handleCancelLog(log)}
                                style={{
                                  padding: '0.28rem 0.5rem',
                                  fontSize: '0.72rem',
                                  borderRadius: '999px',
                                  border: '1px solid #f0c2c2',
                                  background: '#fff5f5',
                                  color: '#9c2b2b',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                }}
                              >
                                <XCircle size={12} /> Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {/* Pagination */}
            {logsMeta.lastPage > 1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', fontSize: '0.82rem' }}>
                <span>
                  Page {logsMeta.currentPage} of {logsMeta.lastPage} ({logsMeta.total} total)
                </span>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    disabled={logsMeta.currentPage <= 1}
                    onClick={() => setLogFilters((f) => ({ ...f, page: Math.max(1, f.page - 1) }))}
                    className="btn-outline"
                    style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem' }}
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={logsMeta.currentPage >= logsMeta.lastPage}
                    onClick={() => setLogFilters((f) => ({ ...f, page: f.page + 1 }))}
                    className="btn-outline"
                    style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem' }}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SETTINGS > WHATSAPP INTEGRATION */}
      {subTab === 'settings' && settings && (
        <form onSubmit={handleSaveSettings} style={{ display: 'grid', gap: '1.25rem' }}>
          {/* Connection Status & Actions */}
          <div style={cardBox}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.85rem', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <Shield size={20} color="#5c111e" />
                <div>
                  <h3 style={{ margin: 0, color: 'var(--forest-800)' }}>
                    Meta WhatsApp Business Cloud API Connection
                  </h3>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-500)' }}>
                    Secrets are encrypted at rest and masked in the Admin UI. Webhook URL:{' '}
                    <code>{settings.webhookUrl}</code>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
                <button
                  type="button"
                  disabled={testingConn}
                  onClick={handleTestConnection}
                  className="btn-outline"
                  style={{ padding: '0.48rem 0.95rem', fontSize: '0.82rem' }}
                >
                  <RefreshCw size={14} /> {testingConn ? 'Testing Meta API...' : 'Test Connection'}
                </button>
                <button type="submit" disabled={saving} className="btn-primary" style={{ padding: '0.48rem 1.1rem', fontSize: '0.82rem' }}>
                  {saving ? 'Saving...' : 'Save WhatsApp Settings'}
                </button>
              </div>
            </div>

            {connectionResult && (
              <div
                style={{
                  padding: '0.75rem 1rem',
                  borderRadius: '12px',
                  background: connectionResult.ok ? '#e7f4ec' : '#fdecec',
                  color: connectionResult.ok ? '#0f5132' : '#9c2b2b',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  marginBottom: '1rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}
              >
                {connectionResult.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                <span>{connectionResult.message}</span>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.9rem' }}>
              <div>
                <label style={labelStyle}>WhatsApp Integration</label>
                <select
                  value={settings.enabled ? '1' : '0'}
                  onChange={(e) => setSettings({ ...settings, enabled: e.target.value === '1' })}
                  style={inputStyle}
                >
                  <option value="0">Disabled</option>
                  <option value="1">Enabled</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Sending Mode</label>
                <select
                  value={settings.sendingMode || 'manual'}
                  onChange={(e) => setSettings({ ...settings, sendingMode: e.target.value })}
                  style={inputStyle}
                >
                  <option value="manual">Manual Send (Free — Open WhatsApp / Copy)</option>
                  <option value="auto_api">Automatic Meta Cloud API (Requires Paid Plan)</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>API Provider</label>
                <input value="Meta Cloud API (Official)" disabled style={{ ...inputStyle, opacity: 0.8 }} />
              </div>
              <div>
                <label style={labelStyle}>Environment</label>
                <select
                  value={settings.environment || 'production'}
                  onChange={(e) => setSettings({ ...settings, environment: e.target.value })}
                  style={inputStyle}
                >
                  <option value="production">Production</option>
                  <option value="testing">Testing / Sandbox Number</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Graph API Version</label>
                <input
                  value={settings.apiVersion || 'v21.0'}
                  onChange={(e) => setSettings({ ...settings, apiVersion: e.target.value })}
                  placeholder="v21.0"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>WhatsApp Business Account ID (WABA)</label>
                <input
                  value={settings.businessAccountId || ''}
                  onChange={(e) => setSettings({ ...settings, businessAccountId: e.target.value })}
                  placeholder="e.g. 123456789012345"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>WhatsApp Phone Number ID</label>
                <input
                  value={settings.phoneNumberId || ''}
                  onChange={(e) => setSettings({ ...settings, phoneNumberId: e.target.value })}
                  placeholder="e.g. 109876543210987"
                  style={inputStyle}
                />
              </div>
            </div>

            {/* Masked Secrets */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.9rem', marginTop: '1rem' }}>
              <div>
                <label style={labelStyle}>
                  Permanent Access Token {settings.hasAccessToken ? `(${settings.accessTokenMasked})` : '(Not set)'}
                </label>
                <input
                  type="password"
                  value={secrets.accessToken}
                  onChange={(e) => setSecrets({ ...secrets, accessToken: e.target.value })}
                  placeholder={settings.hasAccessToken ? 'Leave blank to keep existing token' : 'Paste Meta System User Token'}
                  style={inputStyle}
                  autoComplete="new-password"
                />
              </div>
              <div>
                <label style={labelStyle}>
                  Webhook Verify Token {settings.hasWebhookVerifyToken ? `(${settings.webhookVerifyTokenMasked})` : '(Not set)'}
                </label>
                <input
                  type="password"
                  value={secrets.webhookVerifyToken}
                  onChange={(e) => setSecrets({ ...secrets, webhookVerifyToken: e.target.value })}
                  placeholder={settings.hasWebhookVerifyToken ? 'Leave blank to keep existing' : 'Enter secret verify token'}
                  style={inputStyle}
                  autoComplete="new-password"
                />
              </div>
              <div>
                <label style={labelStyle}>
                  Meta App Secret {settings.hasAppSecret ? `(${settings.appSecretMasked})` : '(Not set)'}
                </label>
                <input
                  type="password"
                  value={secrets.appSecret}
                  onChange={(e) => setSecrets({ ...secrets, appSecret: e.target.value })}
                  placeholder={settings.hasAppSecret ? 'Leave blank to keep existing' : 'Used for X-Hub-Signature-256'}
                  style={inputStyle}
                  autoComplete="new-password"
                />
              </div>
            </div>
          </div>

          {/* Language, Timeouts, Queue, Consent & Cost Rates */}
          <div style={cardBox}>
            <h3 style={{ margin: '0 0 0.9rem', color: 'var(--forest-800)' }}>
              Delivery, Retry, Queue, Consent &amp; Cost Configuration
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '0.85rem' }}>
              <div>
                <label style={labelStyle}>Default Language</label>
                <input
                  value={settings.defaultLanguage || 'en'}
                  onChange={(e) => setSettings({ ...settings, defaultLanguage: e.target.value })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Default Country Code</label>
                <input
                  value={settings.defaultCountryCode || '91'}
                  onChange={(e) => setSettings({ ...settings, defaultCountryCode: e.target.value })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>API Timeout (seconds)</label>
                <input
                  type="number"
                  value={settings.apiTimeoutSeconds ?? 15}
                  onChange={(e) => setSettings({ ...settings, apiTimeoutSeconds: Number(e.target.value) })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Max Retries</label>
                <input
                  type="number"
                  value={settings.maxRetries ?? 3}
                  onChange={(e) => setSettings({ ...settings, maxRetries: Number(e.target.value) })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Rate Limit / Min</label>
                <input
                  type="number"
                  value={settings.rateLimitPerMinute ?? 60}
                  onChange={(e) => setSettings({ ...settings, rateLimitPerMinute: Number(e.target.value) })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Queue Connection</label>
                <select
                  value={settings.queueConnection || 'database'}
                  onChange={(e) => setSettings({ ...settings, queueConnection: e.target.value })}
                  style={inputStyle}
                >
                  <option value="database">database (Hostinger Compatible)</option>
                  <option value="redis">redis</option>
                  <option value="sync">sync (Dev/Immediate)</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Queue Name</label>
                <input
                  value={settings.queueName || 'default'}
                  onChange={(e) => setSettings({ ...settings, queueName: e.target.value })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Require Customer Consent</label>
                <select
                  value={settings.consentRequired ? '1' : '0'}
                  onChange={(e) => setSettings({ ...settings, consentRequired: e.target.value === '1' })}
                  style={inputStyle}
                >
                  <option value="1">Yes (Strict Opt-In Required)</option>
                  <option value="0">No (Utility Only Caution)</option>
                </select>
              </div>
            </div>

            {/* Configurable Cost Rates */}
            <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border-warm)' }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--forest-800)', marginBottom: '0.6rem' }}>
                Estimated Meta Cost Rates (Editable Rate Card — {settings.costRates?.currency || 'INR'})
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem' }}>
                {['marketing', 'utility', 'authentication', 'service'].map((cat) => (
                  <div key={cat}>
                    <label style={labelStyle}>{cat} Rate</label>
                    <input
                      type="number"
                      step="0.01"
                      value={settings.costRates?.[cat] ?? 0}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          costRates: { ...settings.costRates, [cat]: Number(e.target.value) },
                        })
                      }
                      style={inputStyle}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Notification Toggles & Templates */}
          <div style={cardBox}>
            <h3 style={{ margin: '0 0 0.6rem', color: 'var(--forest-800)' }}>
              Notification Triggers &amp; Meta-Approved Templates
            </h3>
            <p style={{ margin: '0 0 1rem', fontSize: '0.8rem', color: 'var(--ink-500)' }}>
              Meta classifies loyalty progress, reward coupons, and reminder messages as <strong>MARKETING</strong>.
              Ensure each template is approved in Meta Business Manager with matching variable positions and language before activating.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.6rem', marginBottom: '1.1rem' }}>
              {[
                ['first_order', '1st Order Delivered'],
                ['second_order', '2nd Order Delivered'],
                ['third_order', '3rd Order Delivered'],
                ['fourth_order', '4th Order Delivered'],
                ['fifth_order_reward', '5th Order Reward Unlocked'],
                ['inactivity_reminder', 'Inactivity Reminder'],
                ['expiry_reminder', 'Reward Expiry Reminder'],
                ['order_utility', 'Order Status Utility'],
              ].map(([key, label]) => (
                <label
                  key={key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.55rem 0.75rem',
                    borderRadius: '10px',
                    background: 'var(--bg-ivory)',
                    border: '1px solid var(--border-warm)',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(settings.enabledEvents?.[key])}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        enabledEvents: { ...settings.enabledEvents, [key]: e.target.checked },
                      })
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            <div style={{ display: 'grid', gap: '0.75rem' }}>
              {Object.entries(settings.templates || {}).map(([tplKey, tpl]) => (
                <div
                  key={tplKey}
                  style={{
                    padding: '0.85rem',
                    borderRadius: '14px',
                    background: 'var(--bg-ivory)',
                    border: '1px solid var(--border-warm)',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: '0.7rem',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--forest-800)' }}>{tplKey}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--ink-500)' }}>
                      Vars ({tpl.variableCount || 0}): {(tpl.variables || []).join(', ')}
                    </div>
                  </div>
                  <div>
                    <label style={labelStyle}>Template Name</label>
                    <input
                      value={tpl.name || ''}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          templates: {
                            ...settings.templates,
                            [tplKey]: { ...tpl, name: e.target.value },
                          },
                        })
                      }
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Meta Category</label>
                    <select
                      value={tpl.category || 'marketing'}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          templates: {
                            ...settings.templates,
                            [tplKey]: { ...tpl, category: e.target.value },
                          },
                        })
                      }
                      style={inputStyle}
                    >
                      <option value="marketing">marketing</option>
                      <option value="utility">utility</option>
                      <option value="authentication">authentication</option>
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Language</label>
                    <input
                      value={tpl.language || 'en'}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          templates: {
                            ...settings.templates,
                            [tplKey]: { ...tpl, language: e.target.value },
                          },
                        })
                      }
                      style={inputStyle}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving Settings...' : 'Save All WhatsApp Settings'}
            </button>
          </div>
        </form>
      )}

      {/* Inspect Message / Payload Modal */}
      {inspectModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(61, 11, 20,0.55)',
            zIndex: 130,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
          onClick={() => setInspectModal(null)}
        >
          <div
            style={{ ...cardBox, width: 'min(620px, 100%)', maxHeight: '80vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
              <h3 style={{ margin: 0, color: 'var(--forest-800)' }}>{inspectModal.title}</h3>
              <button type="button" onClick={() => setInspectModal(null)} className="btn-outline" style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem' }}>
                Close
              </button>
            </div>
            <pre
              style={{
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                padding: '1rem',
                borderRadius: '12px',
                background: 'var(--bg-ivory)',
                border: '1px solid var(--border-warm)',
                fontSize: '0.82rem',
                margin: 0,
              }}
            >
              {inspectModal.content}
            </pre>
          </div>
        </div>
      )}

      {/* Send Test Message Modal */}
      {testModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(61, 11, 20,0.55)',
            zIndex: 130,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
          onClick={() => setTestModalOpen(false)}
        >
          <form
            onSubmit={handleSendTestMessage}
            style={{ ...cardBox, width: 'min(480px, 100%)', display: 'grid', gap: '0.9rem' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, color: 'var(--forest-800)', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <MessageCircle size={18} /> Send Test WhatsApp Message
              </h3>
              <button type="button" onClick={() => setTestModalOpen(false)} className="btn-outline" style={{ padding: '0.3rem 0.7rem', fontSize: '0.76rem' }}>
                Close
              </button>
            </div>

            <div>
              <label style={labelStyle}>Recipient Mobile Number</label>
              <input
                required
                value={testForm.phoneNumber}
                onChange={(e) => setTestForm({ ...testForm, phoneNumber: e.target.value })}
                placeholder="e.g. 9876543210 or 919876543210"
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Send Mode</label>
              <select
                value={testForm.mode}
                onChange={(e) => setTestForm({ ...testForm, mode: e.target.value })}
                style={inputStyle}
              >
                <option value="template">Approved Meta Template</option>
                <option value="text">Session Text (Only within 24h window)</option>
              </select>
            </div>

            {testForm.mode === 'template' ? (
              <div>
                <label style={labelStyle}>Template</label>
                <select
                  value={testForm.templateKey}
                  onChange={(e) => setTestForm({ ...testForm, templateKey: e.target.value })}
                  style={inputStyle}
                >
                  <option value="first_order_delivered">First Order Delivered</option>
                  <option value="second_order_delivered">Second Order Delivered</option>
                  <option value="third_order_delivered">Third Order Delivered</option>
                  <option value="fourth_order_delivered">Fourth Order Delivered</option>
                  <option value="fifth_order_reward_unlocked">Fifth Order Reward Unlocked</option>
                  <option value="loyalty_reminder_inactivity">Inactivity Reminder</option>
                  <option value="loyalty_reminder_expiry">Expiry Reminder</option>
                </select>
              </div>
            ) : (
              <div>
                <label style={labelStyle}>Text Message</label>
                <textarea
                  rows={3}
                  value={testForm.text}
                  onChange={(e) => setTestForm({ ...testForm, text: e.target.value })}
                  style={inputStyle}
                />
              </div>
            )}

            {testOutcome && (
              <div
                style={{
                  padding: '0.75rem',
                  borderRadius: '10px',
                  background: testOutcome.ok ? '#e7f4ec' : '#fdecec',
                  color: testOutcome.ok ? '#0f5132' : '#9c2b2b',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                }}
              >
                {testOutcome.message}
              </div>
            )}

            <button type="submit" disabled={sendingTest} className="btn-primary">
              <Send size={14} /> {sendingTest ? 'Calling Meta API...' : 'Send Live Test Message'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
