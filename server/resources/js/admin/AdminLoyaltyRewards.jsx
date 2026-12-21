import { useState, useEffect, useCallback } from 'react';
import {
  Gift,
  Settings,
  Users,
  Ticket,
  Download,
  RefreshCw,
  Check,
  Clock,
  Ban,
  CheckCircle2,
  Play,
  MessageCircle,
} from 'lucide-react';
import { api } from '../api/client';
import { cardBox, inputStyle, labelStyle } from './adminStyles';
import ManualWhatsAppModal from './ManualWhatsAppModal';

export default function AdminLoyaltyRewards({ notify }) {
  const [subTab, setSubTab] = useState('cycles'); // 'cycles' | 'rewards' | 'settings'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [runningReminders, setRunningReminders] = useState(false);

  const [stats, setStats] = useState(null);
  const [settings, setSettings] = useState(null);
  const [cycles, setCycles] = useState([]);
  const [rewards, setRewards] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [waDraft, setWaDraft] = useState(null);

  const handleOpenManualWhatsApp = async (cycleId) => {
    try {
      const res = await api.createAdminWhatsAppManualDraft({ cycleId });
      setWaDraft(res);
    } catch (err) {
      notify(err.message, true);
    }
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, cyclesRes, rewardsRes] = await Promise.all([
        api.getAdminLoyaltyDashboard(),
        api.getAdminLoyaltyCycles({ search, status: statusFilter }),
        api.getAdminLoyaltyRewards({ search, status: statusFilter }),
      ]);
      setStats(dashRes.stats);
      setSettings(dashRes.settings);
      setCycles(Array.isArray(cyclesRes.cycles) ? cyclesRes.cycles : []);
      setRewards(Array.isArray(rewardsRes.rewards) ? rewardsRes.rewards : []);
    } catch (err) {
      notify(err.message, true);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const res = await api.updateAdminLoyaltySettings(settings);
      setSettings(res.settings);
      notify('Loyalty program & WhatsApp rules updated!');
      loadAll();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSaving(false);
    }
  };

  const handleRewardStatus = async (rewardId, nextStatus) => {
    try {
      await api.updateAdminRewardStatus(rewardId, nextStatus);
      notify(`Reward marked ${nextStatus}`);
      loadAll();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleDownloadPdf = async (cycleId) => {
    try {
      await api.downloadAdminBlob(
        `/admin/loyalty/cycles/${cycleId}/thank-you-card-pdf`,
        `puredesi-thank-you-card-${cycleId}.pdf`
      );
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleRunReminders = async () => {
    setRunningReminders(true);
    try {
      const res = await api.runAdminLoyaltyReminders();
      notify(res.output || res.message || 'Reminders processed.');
    } catch (err) {
      notify(err.message, true);
    } finally {
      setRunningReminders(false);
    }
  };

  if (loading && !settings) {
    return <div style={cardBox}>Loading 5-Step Loyalty Program...</div>;
  }

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.85rem' }}>
        {[
          { label: 'Active 5-Step Cycles', val: stats?.inProgressCycles ?? 0 },
          { label: 'Unlocked Cycles', val: stats?.unlockedCycles ?? 0 },
          { label: 'Redeemed Cycles', val: stats?.redeemedCycles ?? 0 },
          { label: 'Active ₹159 Coupons', val: stats?.activeRewards ?? 0 },
          { label: 'Redeemed Coupons', val: stats?.redeemedRewards ?? 0 },
          { label: 'Total Rewards Redeemed', val: `₹${Number(stats?.totalDiscountGranted || 0).toLocaleString('en-IN')}` },
        ].map((k) => (
          <div key={k.label} style={cardBox}>
            <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--ink-500)', textTransform: 'uppercase' }}>
              {k.label}
            </div>
            <div className="font-serif" style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--forest-800)', marginTop: '0.25rem' }}>
              {k.val}
            </div>
          </div>
        ))}
      </div>

      {/* Sub-tabs */}
      <div style={{ ...cardBox, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {[
            { id: 'cycles', label: `Customer 5-Step Cycles (${cycles.length})`, icon: Users },
            { id: 'rewards', label: `Generated Coupons (${rewards.length})`, icon: Ticket },
            { id: 'settings', label: 'Loyalty & WhatsApp Rules', icon: Settings },
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSubTab(t.id);
                  setStatusFilter('all');
                }}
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
                <Icon size={15} /> {t.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={runningReminders}
          onClick={handleRunReminders}
          className="btn-outline"
          style={{ padding: '0.45rem 0.9rem', fontSize: '0.8rem' }}
        >
          <Play size={14} /> {runningReminders ? 'Running Reminders...' : 'Run Reminder Scheduler'}
        </button>
      </div>

      {/* Filters for Cycles / Rewards */}
      {subTab !== 'settings' && (
        <div style={{ ...cardBox, display: 'flex', flexWrap: 'wrap', gap: '0.7rem', alignItems: 'center' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer name, email, mobile, or reward code..."
            style={{ ...inputStyle, flex: '1 1 240px' }}
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ ...inputStyle, width: 'auto' }}
          >
            <option value="all">All Statuses</option>
            {subTab === 'cycles' ? (
              <>
                <option value="in_progress">In Progress</option>
                <option value="unlocked">Unlocked</option>
                <option value="redeemed">Redeemed</option>
              </>
            ) : (
              <>
                <option value="active">Active</option>
                <option value="redeemed">Redeemed</option>
                <option value="expired">Expired</option>
                <option value="disabled">Disabled</option>
              </>
            )}
          </select>
          <button type="button" onClick={loadAll} className="btn-outline" style={{ padding: '0.48rem 0.85rem', fontSize: '0.8rem' }}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      )}

      {/* TAB: CYCLES */}
      {subTab === 'cycles' && (
        <div style={{ display: 'grid', gap: '0.85rem' }}>
          {cycles.length === 0 ? (
            <div style={cardBox}>No customer loyalty cycles recorded yet. Circle 1 completes automatically upon a customer&apos;s very first eligible paid order.</div>
          ) : (
            cycles.map((c) => (
              <div key={c._id} style={{ ...cardBox, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                    <strong style={{ color: 'var(--forest-800)', fontSize: '1.02rem' }}>
                      {c.customer?.name || 'Customer'}
                    </strong>
                    <span style={{ padding: '0.16rem 0.55rem', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, background: 'var(--bg-parchment)', color: 'var(--forest-800)' }}>
                      Cycle #{c.cycleNumber} • {c.status}
                    </span>
                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: c.customer?.whatsappMarketingConsent ? '#0f5132' : '#856404' }}>
                      {c.customer?.whatsappMarketingConsent ? 'WA Opted-In' : 'No WA Opt-In'}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)', marginTop: '0.2rem' }}>
                    {c.customer?.email} {c.customer?.phone ? `• ${c.customer.phone}` : ''}
                    {c.reward?.rewardCode ? ` • Reward: ${c.reward.rewardCode}` : ''}
                  </div>
                </div>

                {/* 5 Circles */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  {Array.from({ length: c.cycleSize || 5 }, (_, idx) => {
                    const filled = idx + 1 <= (c.completedOrdersCount || 0);
                    return (
                      <div
                        key={idx}
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '999px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.74rem',
                          fontWeight: 800,
                          background: filled ? '#5c111e' : 'var(--bg-ivory)',
                          color: filled ? '#f6dfad' : 'var(--ink-500)',
                          border: filled ? '1.5px solid #5c111e' : '1.5px dashed var(--border-warm)',
                        }}
                      >
                        {filled ? <Check size={14} /> : idx + 1}
                      </div>
                    );
                  })}
                  <span style={{ marginLeft: '0.35rem', fontWeight: 700, fontSize: '0.84rem', color: 'var(--forest-800)' }}>
                    {c.completedOrdersCount}/{c.cycleSize}
                  </span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => handleOpenManualWhatsApp(c._id)}
                    className="btn-primary"
                    style={{ padding: '0.42rem 0.85rem', fontSize: '0.78rem' }}
                  >
                    <MessageCircle size={14} /> Send WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf(c._id)}
                    className="btn-outline"
                    style={{ padding: '0.42rem 0.85rem', fontSize: '0.78rem' }}
                  >
                    <Download size={14} /> Thank-You QR Card PDF
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: REWARDS */}
      {subTab === 'rewards' && (
        <div style={{ ...cardBox, overflowX: 'auto' }}>
          {rewards.length === 0 ? (
            <div>No ₹159 reward coupons generated yet.</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-warm)', textAlign: 'left', color: 'var(--ink-500)' }}>
                  <th style={{ padding: '0.55rem' }}>Reward Code</th>
                  <th style={{ padding: '0.55rem' }}>Customer</th>
                  <th style={{ padding: '0.55rem' }}>Discount / Min Cart</th>
                  <th style={{ padding: '0.55rem' }}>Status</th>
                  <th style={{ padding: '0.55rem' }}>Issued / Expires</th>
                  <th style={{ padding: '0.55rem' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rewards.map((r) => (
                  <tr key={r._id} style={{ borderBottom: '1px solid var(--border-warm)' }}>
                    <td style={{ padding: '0.6rem 0.55rem' }}>
                      <code style={{ fontWeight: 800, color: 'var(--forest-800)' }}>{r.rewardCode}</code>
                    </td>
                    <td style={{ padding: '0.6rem 0.55rem' }}>
                      <strong>{r.customer?.name || 'Customer'}</strong>
                      <div style={{ fontSize: '0.72rem', color: 'var(--ink-500)' }}>{r.customer?.email}</div>
                    </td>
                    <td style={{ padding: '0.6rem 0.55rem' }}>
                      ₹{r.rewardAmount} OFF
                      <div style={{ fontSize: '0.72rem', color: 'var(--ink-500)' }}>
                        Min cart: {r.minOrderAmount > 0 ? `₹${r.minOrderAmount}` : 'None'}
                      </div>
                    </td>
                    <td style={{ padding: '0.6rem 0.55rem', fontWeight: 700, textTransform: 'uppercase' }}>{r.status}</td>
                    <td style={{ padding: '0.6rem 0.55rem', fontSize: '0.74rem' }}>
                      <div>Issued: {r.issuedAt ? new Date(r.issuedAt).toLocaleDateString('en-IN') : '—'}</div>
                      <div>Expires: {r.expiresAt ? new Date(r.expiresAt).toLocaleDateString('en-IN') : '—'}</div>
                      {r.redeemedOrderNumber && <div>Order: #{r.redeemedOrderNumber}</div>}
                    </td>
                    <td style={{ padding: '0.6rem 0.55rem' }}>
                      {r.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => handleRewardStatus(r._id, 'disabled')}
                          className="btn-outline"
                          style={{ padding: '0.28rem 0.6rem', fontSize: '0.74rem' }}
                        >
                          <Ban size={12} /> Disable
                        </button>
                      )}
                      {r.status === 'disabled' && (
                        <button
                          type="button"
                          onClick={() => handleRewardStatus(r._id, 'active')}
                          className="btn-primary"
                          style={{ padding: '0.28rem 0.6rem', fontSize: '0.74rem' }}
                        >
                          <CheckCircle2 size={12} /> Enable
                        </button>
                      )}
                      {r.status === 'redeemed' && (
                        <span style={{ fontSize: '0.74rem', color: 'var(--ink-500)' }}>
                          <Clock size={12} style={{ display: 'inline' }} /> Redeemed
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* TAB: SETTINGS */}
      {subTab === 'settings' && settings && (
        <form onSubmit={handleSaveSettings} style={{ display: 'grid', gap: '1.25rem' }}>
          <div style={cardBox}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
              <Gift size={20} color="#c88a1e" />
              <h3 style={{ margin: 0, color: 'var(--forest-800)' }}>5-Step Loyalty Program Rules</h3>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.85rem' }}>
              <div>
                <label style={labelStyle}>Program Status</label>
                <select
                  value={settings.isEnabled ? '1' : '0'}
                  onChange={(e) => setSettings({ ...settings, isEnabled: e.target.value === '1' })}
                  style={inputStyle}
                >
                  <option value="1">Enabled</option>
                  <option value="0">Disabled</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Cycle Size (Orders)</label>
                <input
                  type="number"
                  value={settings.cycleSize ?? 5}
                  onChange={(e) => setSettings({ ...settings, cycleSize: Number(e.target.value) })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Reward Amount (₹)</label>
                <input
                  type="number"
                  value={settings.rewardAmount ?? 159}
                  onChange={(e) => setSettings({ ...settings, rewardAmount: Number(e.target.value) })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Min Cart to Redeem (₹)</label>
                <input
                  type="number"
                  value={settings.minOrderAmount ?? 0}
                  onChange={(e) => setSettings({ ...settings, minOrderAmount: Number(e.target.value) })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Min Qualifying Order (₹)</label>
                <input
                  type="number"
                  value={settings.minQualifyingOrderAmount ?? 0}
                  onChange={(e) => setSettings({ ...settings, minQualifyingOrderAmount: Number(e.target.value) })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Coupon Validity (Days)</label>
                <input
                  type="number"
                  value={settings.couponValidityDays ?? 90}
                  onChange={(e) => setSettings({ ...settings, couponValidityDays: Number(e.target.value) })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Reset Cycle After Redemption</label>
                <select
                  value={settings.autoResetCycleOnRedemption ? '1' : '0'}
                  onChange={(e) => setSettings({ ...settings, autoResetCycleOnRedemption: e.target.value === '1' })}
                  style={inputStyle}
                >
                  <option value="1">Yes (Start New 5-Step Cycle)</option>
                  <option value="0">No (One-Time Cycle)</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Count Test Orders</label>
                <select
                  value={settings.countTestOrders ? '1' : '0'}
                  onChange={(e) => setSettings({ ...settings, countTestOrders: e.target.value === '1' })}
                  style={inputStyle}
                >
                  <option value="0">No (Recommended)</option>
                  <option value="1">Yes</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Count Admin-Created Orders</label>
                <select
                  value={settings.countAdminOrders ? '1' : '0'}
                  onChange={(e) => setSettings({ ...settings, countAdminOrders: e.target.value === '1' })}
                  style={inputStyle}
                >
                  <option value="0">No (Recommended)</option>
                  <option value="1">Yes</option>
                </select>
              </div>
            </div>
          </div>

          <div style={cardBox}>
            <h3 style={{ margin: '0 0 0.9rem', color: 'var(--forest-800)' }}>
              Loyalty WhatsApp Automation &amp; Reminder Scheduler
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.65rem', marginBottom: '1rem' }}>
              {[
                ['whatsappEnabled', 'Loyalty WhatsApp Enabled'],
                ['firstOrderMsgEnabled', '1st Order Delivered Message'],
                ['progressMsgEnabled', '2nd–4th Progress Messages'],
                ['rewardUnlockedMsgEnabled', '5th Order Reward Unlocked'],
                ['reminderMsgEnabled', 'Scheduled Reminder Messages'],
                ['requireWhatsappConsent', 'Require Customer Consent'],
              ].map(([key, label]) => (
                <label
                  key={key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.6rem 0.8rem',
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
                    checked={Boolean(settings[key])}
                    onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.85rem' }}>
              <div>
                <label style={labelStyle}>Inactivity Reminder (Days)</label>
                <input
                  type="number"
                  value={settings.inactivityReminderDays ?? 21}
                  onChange={(e) => setSettings({ ...settings, inactivityReminderDays: Number(e.target.value) })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Primary Expiry Reminder (Days Before)</label>
                <input
                  type="number"
                  value={settings.expiryReminderDaysPrimary ?? 30}
                  onChange={(e) => setSettings({ ...settings, expiryReminderDaysPrimary: Number(e.target.value) })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Final Expiry Reminder (Days Before)</label>
                <input
                  type="number"
                  value={settings.expiryReminderDaysFinal ?? 7}
                  onChange={(e) => setSettings({ ...settings, expiryReminderDaysFinal: Number(e.target.value) })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Reminder Cooldown (Hours)</label>
                <input
                  type="number"
                  value={settings.reminderCooldownHours ?? 72}
                  onChange={(e) => setSettings({ ...settings, reminderCooldownHours: Number(e.target.value) })}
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
            </div>
          </div>

          <div>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : 'Save Loyalty Program Settings'}
            </button>
          </div>
        </form>
      )}
      {waDraft && (
        <ManualWhatsAppModal
          draft={waDraft}
          onClose={() => setWaDraft(null)}
          onMarkedSent={loadAll}
          notify={notify}
        />
      )}
    </div>
  );
}
