import { useState, useEffect, useCallback } from 'react';
import {
  Gift,
  Search,
  Download,
  Printer,
  QrCode,
  RefreshCw,
  Calendar,
  Ban,
  CheckCircle2,
  XCircle,
  Send,
  Eye,
  Sliders,
  BarChart3,
  CreditCard,
  FileText,
  X,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  TrendingUp,
} from 'lucide-react';
import { api } from '../api/client';
import { cardBox, inputStyle, labelStyle, STATUS_COLORS } from './adminStyles';
import LoyaltyCardPreviewModal, { LoyaltyCardVisual } from './LoyaltyCardPreviewModal';

const SUB_TABS = [
  { id: 'overview', label: 'Analytics & Reports', icon: BarChart3 },
  { id: 'rewards', label: 'Reward Management', icon: Gift },
  { id: 'cards', label: 'Physical Card Studio', icon: CreditCard },
  { id: 'settings', label: 'Program & WhatsApp Settings', icon: Sliders },
];

function downloadBlobFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export default function AdminLoyaltyRewards({ products = [], categories = [], notify }) {
  const [subTab, setSubTab] = useState('overview');
  const [dashboard, setDashboard] = useState(null);
  const [rewards, setRewards] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, lastPage: 1, perPage: 20, total: 0 });
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [busyId, setBusyId] = useState('');

  // Filters
  const [filters, setFilters] = useState({
    search: '',
    status: 'all',
    whatsappStatus: 'all',
    issueFrom: '',
    issueTo: '',
    expiryFrom: '',
    expiryTo: '',
    redeemFrom: '',
    redeemTo: '',
    page: 1,
  });

  const [selectedIds, setSelectedIds] = useState([]);
  const [previewReward, setPreviewReward] = useState(null);
  const [detailData, setDetailData] = useState(null);
  const [qrModalReward, setQrModalReward] = useState(null);
  const [extendModal, setExtendModal] = useState({ reward: null, days: 30 });
  const [confirmAction, setConfirmAction] = useState(null);

  // Settings form state
  const [settingsForm, setSettingsForm] = useState(null);
  const [tokenInputs, setTokenInputs] = useState({ whatsappAccessToken: '', whatsappAppSecret: '' });
  const [savingSettings, setSavingSettings] = useState(false);

  const loadDashboardAndSettings = useCallback(async () => {
    try {
      const [dash, cfg] = await Promise.all([
        api.getAdminLoyaltyDashboard(),
        api.getAdminLoyaltySettings(),
      ]);
      setDashboard(dash);
      setSettings(cfg);
      setSettingsForm(cfg);
    } catch (err) {
      notify(err.message || 'Failed to load loyalty dashboard', true);
    }
  }, [notify]);

  const loadRewards = useCallback(async () => {
    setLoading(true);
    setListError('');
    try {
      const res = await api.getAdminLoyaltyRewards(filters);
      setRewards(res.data || []);
      setPagination(res.pagination || { currentPage: 1, lastPage: 1, perPage: 20, total: 0 });
    } catch (err) {
      setListError(err.message || 'Failed to fetch rewards');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadDashboardAndSettings();
  }, [loadDashboardAndSettings]);

  useEffect(() => {
    loadRewards();
  }, [loadRewards]);

  const handleDownloadCardPdf = async (reward, printReady = true) => {
    try {
      const blob = await api.downloadAdminBlob(
        `/admin/loyalty/rewards/${reward.id}/card-pdf?printReady=${printReady ? '1' : '0'}`
      );
      downloadBlobFile(blob, `pure-desi-card-${reward.couponCode}.pdf`);
      notify(`Downloaded card PDF for ${reward.couponCode}`);
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleBulkCardsPdf = async () => {
    try {
      const blob = await api.downloadAdminBlob('/admin/loyalty/rewards/bulk-cards-pdf', {
        method: 'POST',
        body: selectedIds.length > 0 ? { rewardIds: selectedIds, printReady: true } : { ...filters, printReady: true },
      });
      downloadBlobFile(blob, `pure-desi-reward-cards-batch.pdf`);
      notify(
        selectedIds.length > 0
          ? `Generated print-ready PDF for ${selectedIds.length} selected cards`
          : 'Generated print-ready batch PDF'
      );
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleExportCsv = async () => {
    try {
      const qs = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v && v !== 'all' && k !== 'page') qs.set(k, String(v));
      });
      const blob = await api.downloadAdminBlob(`/admin/loyalty/export/csv?${qs.toString()}`);
      downloadBlobFile(blob, `pure-desi-loyalty-report.csv`);
      notify('Exported CSV report');
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleExportPdfReport = async () => {
    try {
      const qs = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v && v !== 'all' && k !== 'page') qs.set(k, String(v));
      });
      const blob = await api.downloadAdminBlob(`/admin/loyalty/export/pdf?${qs.toString()}`);
      downloadBlobFile(blob, `pure-desi-loyalty-report.pdf`);
      notify('Exported PDF summary report');
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleViewDetails = async (reward) => {
    setBusyId(String(reward.id));
    try {
      const detail = await api.getAdminLoyaltyRewardDetail(reward.id);
      setDetailData(detail);
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusyId('');
    }
  };

  const handleConfirmDestructive = async () => {
    if (!confirmAction) return;
    const { reward, type } = confirmAction;
    setBusyId(String(reward.id));
    try {
      if (type === 'disable') await api.disableLoyaltyReward(reward.id);
      else if (type === 'enable') await api.enableLoyaltyReward(reward.id);
      else if (type === 'cancel') await api.cancelLoyaltyReward(reward.id);
      notify(`Reward ${reward.couponCode} updated.`);
      setConfirmAction(null);
      await Promise.all([loadRewards(), loadDashboardAndSettings()]);
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusyId('');
    }
  };

  const handleExtendExpiry = async (e) => {
    e.preventDefault();
    if (!extendModal.reward) return;
    setBusyId(String(extendModal.reward.id));
    try {
      await api.extendLoyaltyReward(extendModal.reward.id, { days: Number(extendModal.days) });
      notify(`Extended ${extendModal.reward.couponCode} by ${extendModal.days} days`);
      setExtendModal({ reward: null, days: 30 });
      await Promise.all([loadRewards(), loadDashboardAndSettings()]);
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusyId('');
    }
  };

  const handleResendReminder = async (reward) => {
    setBusyId(String(reward.id));
    try {
      const res = await api.resendLoyaltyReminder(reward.id);
      notify(res.message || 'WhatsApp reminder queued');
      await Promise.all([loadRewards(), loadDashboardAndSettings()]);
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusyId('');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!settingsForm) return;
    setSavingSettings(true);
    try {
      const payload = {
        ...settingsForm,
        ...(tokenInputs.whatsappAccessToken.trim()
          ? { whatsappAccessToken: tokenInputs.whatsappAccessToken.trim() }
          : {}),
        ...(tokenInputs.whatsappAppSecret.trim()
          ? { whatsappAppSecret: tokenInputs.whatsappAppSecret.trim() }
          : {}),
      };
      const res = await api.updateAdminLoyaltySettings(payload);
      setSettings(res.settings);
      setSettingsForm(res.settings);
      setTokenInputs({ whatsappAccessToken: '', whatsappAppSecret: '' });
      notify(res.message || 'Loyalty settings saved!');
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSavingSettings(false);
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === rewards.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(rewards.map((r) => r.id));
    }
  };

  const maxChartVal = Math.max(
    1,
    ...(dashboard?.dailySeries || []).map((d) => Math.max(d.issued || 0, d.redeemed || 0))
  );

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      {/* Sub-Navigation Pills */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {SUB_TABS.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.58rem 1.05rem',
                  borderRadius: '999px',
                  border: active ? 'none' : '1px solid var(--border-warm)',
                  background: active ? 'var(--forest-800)' : 'var(--bg-card)',
                  color: active ? '#f6dfad' : 'var(--forest-800)',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                }}
              >
                <Icon size={15} /> {t.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleExportCsv}
            className="btn-outline"
            style={{ padding: '0.45rem 0.9rem', fontSize: '0.78rem' }}
          >
            <Download size={14} /> Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportPdfReport}
            className="btn-outline"
            style={{ padding: '0.45rem 0.9rem', fontSize: '0.78rem' }}
          >
            <FileText size={14} /> Export PDF Report
          </button>
        </div>
      </div>

      {/* TAB 1: ANALYTICS & REPORTS */}
      {subTab === 'overview' && (
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: '0.95rem' }}>
            {[
              { label: 'Total Rewards Generated', val: dashboard?.totalRewards ?? 0, sub: `${dashboard?.activeRewards ?? 0} Active • ${dashboard?.reservedRewards ?? 0} In Checkout` },
              { label: 'Redeemed Rewards', val: dashboard?.redeemedRewards ?? 0, sub: `${dashboard?.redemptionRate ?? 0}% Redemption Rate` },
              { label: 'Expired / Inactive', val: (dashboard?.expiredRewards ?? 0) + (dashboard?.cancelledRewards ?? 0) + (dashboard?.disabledRewards ?? 0), sub: `${dashboard?.expiredRewards ?? 0} Expired` },
              { label: 'Total Discount Given', val: `₹${Number(dashboard?.totalDiscountGiven ?? 0).toLocaleString('en-IN')}`, sub: `${dashboard?.repeatOrdersGenerated ?? 0} Repeat Orders` },
              { label: 'Revenue From Redemptions', val: `₹${Number(dashboard?.revenueFromRedemptions ?? 0).toLocaleString('en-IN')}`, sub: `${dashboard?.repeatCustomerPercentage ?? 0}% Repeat Customer Rate` },
              { label: 'WhatsApp Reminders', val: dashboard?.whatsappSent ?? 0, sub: `${dashboard?.whatsappDelivered ?? 0} Delivered • ${dashboard?.whatsappFailed ?? 0} Failed` },
            ].map((kpi) => (
              <div key={kpi.label} style={{ ...cardBox, display: 'grid', gap: '0.3rem' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--ink-500)', textTransform: 'uppercase' }}>
                  {kpi.label}
                </span>
                <div className="font-serif" style={{ fontSize: '1.9rem', fontWeight: 700, color: 'var(--forest-800)' }}>
                  {kpi.val}
                </div>
                <span style={{ fontSize: '0.76rem', color: 'var(--ink-500)' }}>{kpi.sub}</span>
              </div>
            ))}
          </div>

          {/* Responsive 14-Day Issuance vs Redemption Chart */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.15rem' }}>
            <div style={cardBox}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <div>
                  <h3 style={{ margin: 0, color: 'var(--forest-800)', fontSize: '1.2rem' }}>
                    14-Day Reward Issuance vs Redemption
                  </h3>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-500)' }}>
                    Real-time database activity across delivered &amp; repeat orders
                  </div>
                </div>
                <TrendingUp size={18} color="#c88a1e" />
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-end', gap: '6px', height: '160px', paddingTop: '12px', borderBottom: '1px solid var(--border-warm)' }}>
                {(dashboard?.dailySeries || []).map((day) => {
                  const issuedH = Math.round(((day.issued || 0) / maxChartVal) * 120);
                  const redeemedH = Math.round(((day.redeemed || 0) / maxChartVal) * 120);
                  return (
                    <div
                      key={day.date}
                      style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}
                      title={`${day.label}: ${day.issued} issued, ${day.redeemed} redeemed`}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '2px', height: '125px' }}>
                        <div
                          style={{
                            width: '9px',
                            height: `${Math.max(3, issuedH)}px`,
                            background: '#143d29',
                            borderRadius: '3px 3px 0 0',
                          }}
                        />
                        <div
                          style={{
                            width: '9px',
                            height: `${Math.max(3, redeemedH)}px`,
                            background: '#c88a1e',
                            borderRadius: '3px 3px 0 0',
                          }}
                        />
                      </div>
                      <span style={{ fontSize: '0.62rem', color: 'var(--ink-500)', whiteSpace: 'nowrap' }}>
                        {day.label.split(' ')[0]}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'flex', gap: '1.1rem', marginTop: '0.75rem', fontSize: '0.76rem' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ width: 10, height: 10, background: '#143d29', borderRadius: 2 }} /> Issued
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ width: 10, height: 10, background: '#c88a1e', borderRadius: 2 }} /> Redeemed
                </span>
              </div>
            </div>

            {/* WhatsApp & Conversion Breakdown */}
            <div style={cardBox}>
              <h3 style={{ margin: '0 0 1rem', color: 'var(--forest-800)', fontSize: '1.2rem' }}>
                WhatsApp &amp; Conversion Health
              </h3>
              <div style={{ display: 'grid', gap: '0.75rem', fontSize: '0.86rem' }}>
                {[
                  { label: 'Reward Conversion Rate', value: `${dashboard?.redemptionRate ?? 0}%`, pct: Math.min(100, dashboard?.redemptionRate ?? 0), color: '#143d29' },
                  { label: 'Repeat Customer Share', value: `${dashboard?.repeatCustomerPercentage ?? 0}%`, pct: Math.min(100, dashboard?.repeatCustomerPercentage ?? 0), color: '#c88a1e' },
                  {
                    label: 'WhatsApp Delivery Rate',
                    value: dashboard?.whatsappSent > 0
                      ? `${Math.round(((dashboard?.whatsappDelivered ?? 0) / dashboard.whatsappSent) * 100)}%`
                      : '—',
                    pct: dashboard?.whatsappSent > 0
                      ? Math.round(((dashboard?.whatsappDelivered ?? 0) / dashboard.whatsappSent) * 100)
                      : 0,
                    color: '#1e5439',
                  },
                ].map((bar) => (
                  <div key={bar.label}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem', fontWeight: 600 }}>
                      <span>{bar.label}</span>
                      <span>{bar.value}</span>
                    </div>
                    <div style={{ height: '8px', borderRadius: '999px', background: 'var(--bg-parchment)', overflow: 'hidden' }}>
                      <div style={{ width: `${bar.pct}%`, height: '100%', background: bar.color }} />
                    </div>
                  </div>
                ))}

                <div
                  style={{
                    marginTop: '0.4rem',
                    padding: '0.8rem',
                    borderRadius: '12px',
                    background: 'var(--bg-ivory)',
                    border: '1px solid var(--border-warm)',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: '0.5rem',
                    textAlign: 'center',
                    fontSize: '0.76rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '1rem', color: '#143d29' }}>{dashboard?.whatsappSent ?? 0}</div>
                    <div>Sent</div>
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '1rem', color: '#0f5132' }}>{dashboard?.whatsappDelivered ?? 0}</div>
                    <div>Delivered</div>
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '1rem', color: '#856404' }}>{dashboard?.whatsappQueued ?? 0}</div>
                    <div>Queued</div>
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '1rem', color: '#9c2b2b' }}>{dashboard?.whatsappFailed ?? 0}</div>
                    <div>Failed</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: REWARD MANAGEMENT TABLE */}
      {subTab === 'rewards' && (
        <div style={{ display: 'grid', gap: '1rem' }}>
          {/* Search & Filters Card */}
          <div style={{ ...cardBox, display: 'grid', gap: '0.85rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.7rem' }}>
              <div style={{ position: 'relative' }}>
                <Search size={15} color="#6e6659" style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  value={filters.search}
                  onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
                  placeholder="Code, Customer, Mobile, Order #"
                  style={{ ...inputStyle, paddingLeft: '2.1rem' }}
                />
              </div>

              <select
                value={filters.status}
                onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}
                style={inputStyle}
                aria-label="Filter by status"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="reserved">Reserved</option>
                <option value="redeemed">Redeemed</option>
                <option value="expired">Expired</option>
                <option value="disabled">Disabled</option>
                <option value="cancelled">Cancelled</option>
              </select>

              <select
                value={filters.whatsappStatus}
                onChange={(e) => setFilters((f) => ({ ...f, whatsappStatus: e.target.value, page: 1 }))}
                style={inputStyle}
                aria-label="Filter by WhatsApp status"
              >
                <option value="all">All WhatsApp Statuses</option>
                <option value="not_sent">Not Sent</option>
                <option value="queued">Queued</option>
                <option value="sent">Sent</option>
                <option value="delivered">Delivered</option>
                <option value="read">Read</option>
                <option value="failed">Failed</option>
                <option value="skipped">Skipped</option>
              </select>

              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <input
                  type="date"
                  value={filters.issueFrom}
                  onChange={(e) => setFilters((f) => ({ ...f, issueFrom: e.target.value, page: 1 }))}
                  title="Issued From"
                  style={inputStyle}
                />
                <input
                  type="date"
                  value={filters.issueTo}
                  onChange={(e) => setFilters((f) => ({ ...f, issueTo: e.target.value, page: 1 }))}
                  title="Issued To"
                  style={inputStyle}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.7rem' }}>
              <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--ink-500)', whiteSpace: 'nowrap' }}>Expiry:</span>
                <input
                  type="date"
                  value={filters.expiryFrom}
                  onChange={(e) => setFilters((f) => ({ ...f, expiryFrom: e.target.value, page: 1 }))}
                  style={inputStyle}
                />
                <input
                  type="date"
                  value={filters.expiryTo}
                  onChange={(e) => setFilters((f) => ({ ...f, expiryTo: e.target.value, page: 1 }))}
                  style={inputStyle}
                />
              </div>
              <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--ink-500)', whiteSpace: 'nowrap' }}>Redeemed:</span>
                <input
                  type="date"
                  value={filters.redeemFrom}
                  onChange={(e) => setFilters((f) => ({ ...f, redeemFrom: e.target.value, page: 1 }))}
                  style={inputStyle}
                />
                <input
                  type="date"
                  value={filters.redeemTo}
                  onChange={(e) => setFilters((f) => ({ ...f, redeemTo: e.target.value, page: 1 }))}
                  style={inputStyle}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={handleBulkCardsPdf}
                  className="btn-primary"
                  style={{ padding: '0.48rem 0.95rem', fontSize: '0.78rem' }}
                >
                  <Printer size={14} />{' '}
                  {selectedIds.length > 0
                    ? `Print Selected (${selectedIds.length})`
                    : 'Bulk Print Cards PDF'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFilters({
                      search: '',
                      status: 'all',
                      whatsappStatus: 'all',
                      issueFrom: '',
                      issueTo: '',
                      expiryFrom: '',
                      expiryTo: '',
                      redeemFrom: '',
                      redeemTo: '',
                      page: 1,
                    })
                  }
                  className="btn-outline"
                  style={{ padding: '0.45rem 0.85rem', fontSize: '0.78rem' }}
                >
                  <RefreshCw size={13} /> Reset
                </button>
              </div>
            </div>
          </div>

          {/* Table */}
          <div style={{ ...cardBox, padding: 0, overflow: 'hidden' }}>
            {listError ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#9c2b2b' }}>
                {listError}
              </div>
            ) : loading ? (
              <div style={{ padding: '1.5rem', display: 'grid', gap: '0.75rem' }}>
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    style={{
                      height: '44px',
                      borderRadius: '10px',
                      background: 'var(--bg-parchment)',
                      opacity: 0.65,
                    }}
                  />
                ))}
              </div>
            ) : rewards.length === 0 ? (
              <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--ink-500)' }}>
                <Gift size={34} color="#c88a1e" style={{ margin: '0 auto 0.6rem' }} />
                <div style={{ fontWeight: 700, color: 'var(--forest-800)' }}>No loyalty rewards match your filters</div>
                <div style={{ fontSize: '0.84rem', marginTop: '0.25rem' }}>
                  Rewards are automatically generated when eligible first orders are marked Delivered.
                </div>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', minWidth: '1160px' }}>
                  <thead>
                    <tr style={{ background: 'var(--bg-parchment)', color: 'var(--forest-800)', textAlign: 'left' }}>
                      <th style={{ padding: '0.75rem' }}>
                        <input
                          type="checkbox"
                          checked={rewards.length > 0 && selectedIds.length === rewards.length}
                          onChange={toggleSelectAll}
                          aria-label="Select all rewards"
                        />
                      </th>
                      <th style={{ padding: '0.75rem 0.55rem' }}>Reward ID / Code</th>
                      <th style={{ padding: '0.75rem 0.55rem' }}>Customer</th>
                      <th style={{ padding: '0.75rem 0.55rem' }}>Orig Order</th>
                      <th style={{ padding: '0.75rem 0.55rem' }}>Value / Min</th>
                      <th style={{ padding: '0.75rem 0.55rem' }}>Issued / Expiry</th>
                      <th style={{ padding: '0.75rem 0.55rem' }}>Redeemed</th>
                      <th style={{ padding: '0.75rem 0.55rem' }}>Status</th>
                      <th style={{ padding: '0.75rem 0.55rem' }}>WhatsApp</th>
                      <th style={{ padding: '0.75rem 0.55rem', textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rewards.map((rw) => {
                      const st = STATUS_COLORS[rw.status] || STATUS_COLORS.active;
                      const wa = STATUS_COLORS[rw.whatsappStatus] || STATUS_COLORS.not_sent;
                      return (
                        <tr key={rw.id} style={{ borderTop: '1px solid var(--border-warm)' }}>
                          <td style={{ padding: '0.68rem 0.75rem' }}>
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(rw.id)}
                              onChange={() => toggleSelect(rw.id)}
                              aria-label={`Select ${rw.couponCode}`}
                            />
                          </td>
                          <td style={{ padding: '0.68rem 0.55rem' }}>
                            <div style={{ fontWeight: 800, color: 'var(--forest-800)', letterSpacing: '0.04em' }}>
                              {rw.couponCode}
                            </div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--ink-500)' }}>{rw.rewardUid}</div>
                          </td>
                          <td style={{ padding: '0.68rem 0.55rem' }}>
                            <div style={{ fontWeight: 600 }}>{rw.customerName}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--ink-500)' }}>
                              {[rw.customerPhone, rw.customerEmail].filter(Boolean).join(' • ')}
                            </div>
                          </td>
                          <td style={{ padding: '0.68rem 0.55rem', fontWeight: 600 }}>#{rw.originalOrderNumber}</td>
                          <td style={{ padding: '0.68rem 0.55rem' }}>
                            <strong>₹{rw.discountAmount}</strong>
                            <div style={{ fontSize: '0.72rem', color: 'var(--ink-500)' }}>Min ₹{rw.minOrderAmount}</div>
                          </td>
                          <td style={{ padding: '0.68rem 0.55rem', fontSize: '0.74rem' }}>
                            <div>{rw.issuedAt ? new Date(rw.issuedAt).toLocaleDateString('en-IN') : '—'}</div>
                            <div style={{ color: 'var(--ink-500)' }}>
                              Exp: {rw.expiresAt ? new Date(rw.expiresAt).toLocaleDateString('en-IN') : '—'}
                            </div>
                          </td>
                          <td style={{ padding: '0.68rem 0.55rem', fontSize: '0.74rem' }}>
                            {rw.redeemedOrderNumber ? (
                              <>
                                <strong>#{rw.redeemedOrderNumber}</strong>
                                <div style={{ color: 'var(--ink-500)' }}>
                                  {rw.redeemedAt ? new Date(rw.redeemedAt).toLocaleDateString('en-IN') : ''}
                                </div>
                              </>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td style={{ padding: '0.68rem 0.55rem' }}>
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '0.18rem 0.55rem',
                                borderRadius: '999px',
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                background: st.bg,
                                color: st.text,
                              }}
                            >
                              {rw.status}
                            </span>
                          </td>
                          <td style={{ padding: '0.68rem 0.55rem' }}>
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '0.18rem 0.55rem',
                                borderRadius: '999px',
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                background: wa.bg,
                                color: wa.text,
                              }}
                            >
                              {rw.whatsappStatus}
                            </span>
                          </td>
                          <td style={{ padding: '0.68rem 0.55rem', textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '0.3rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                              <button type="button" title="View Details" onClick={() => handleViewDetails(rw)} style={iconBtnStyle} disabled={busyId === String(rw.id)}>
                                <Eye size={14} />
                              </button>
                              <button type="button" title="View QR Code" onClick={() => setQrModalReward(rw)} style={iconBtnStyle}>
                                <QrCode size={14} />
                              </button>
                              <button type="button" title="Preview & Print Card" onClick={() => setPreviewReward(rw)} style={iconBtnStyle}>
                                <CreditCard size={14} />
                              </button>
                              <button type="button" title="Download Card PDF" onClick={() => handleDownloadCardPdf(rw, true)} style={iconBtnStyle}>
                                <Download size={14} />
                              </button>
                              {rw.status === 'active' && rw.customerPhone && (
                                <button type="button" title="Resend WhatsApp Reminder" onClick={() => handleResendReminder(rw)} style={iconBtnStyle}>
                                  <Send size={14} />
                                </button>
                              )}
                              {rw.status !== 'redeemed' && (
                                <button type="button" title="Extend Expiry" onClick={() => setExtendModal({ reward: rw, days: 30 })} style={iconBtnStyle}>
                                  <Calendar size={14} />
                                </button>
                              )}
                              {rw.status === 'active' && (
                                <button type="button" title="Disable Reward" onClick={() => setConfirmAction({ reward: rw, type: 'disable' })} style={iconBtnStyle}>
                                  <Ban size={14} />
                                </button>
                              )}
                              {rw.status === 'disabled' && (
                                <button type="button" title="Enable Reward" onClick={() => setConfirmAction({ reward: rw, type: 'enable' })} style={iconBtnStyle}>
                                  <CheckCircle2 size={14} color="#0f5132" />
                                </button>
                              )}
                              {!['redeemed', 'cancelled'].includes(rw.status) && (
                                <button type="button" title="Cancel Reward" onClick={() => setConfirmAction({ reward: rw, type: 'cancel' })} style={{ ...iconBtnStyle, color: '#9c2b2b' }}>
                                  <XCircle size={14} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {pagination.lastPage > 1 && (
              <div
                style={{
                  padding: '0.85rem 1.1rem',
                  borderTop: '1px solid var(--border-warm)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.82rem',
                }}
              >
                <span>
                  Page {pagination.currentPage} of {pagination.lastPage} ({pagination.total} total)
                </span>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <button
                    type="button"
                    disabled={pagination.currentPage <= 1}
                    onClick={() => setFilters((f) => ({ ...f, page: Math.max(1, f.page - 1) }))}
                    className="btn-outline"
                    style={{ padding: '0.35rem 0.7rem', fontSize: '0.78rem' }}
                  >
                    <ChevronLeft size={14} /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={pagination.currentPage >= pagination.lastPage}
                    onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                    className="btn-outline"
                    style={{ padding: '0.35rem 0.7rem', fontSize: '0.78rem' }}
                  >
                    Next <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PHYSICAL CARD STUDIO */}
      {subTab === 'cards' && settingsForm && (
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          <div style={cardBox}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
              <div>
                <h3 style={{ margin: 0, color: 'var(--forest-800)', fontSize: '1.25rem' }}>
                  Physical Loyalty Card Front &amp; Back Studio
                </h3>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)' }}>
                  Customize your parcel insert card layout, print dimensions, bleed margin, and crop marks.
                </div>
              </div>
              <button
                type="button"
                onClick={handleBulkCardsPdf}
                className="btn-primary"
                style={{ padding: '0.52rem 1rem', fontSize: '0.82rem' }}
              >
                <Printer size={15} /> Export Print-Ready Batch PDF
              </button>
            </div>

            <LoyaltyCardVisual
              reward={rewards[0] || { couponCode: 'PD-7K9X2', discountAmount: settingsForm.rewardAmount, minOrderAmount: settingsForm.minOrderAmount }}
              design={settingsForm.cardDesignConfig || {}}
              allowCombination={Boolean(settingsForm.allowCouponCombination)}
              validityDays={Number(settingsForm.validityDays || 90)}
            />
          </div>

          <form onSubmit={handleSaveSettings} style={{ ...cardBox, display: 'grid', gap: '1rem' }}>
            <h4 style={{ margin: 0, color: 'var(--forest-800)' }}>Card Design &amp; Print Dimensions</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem' }}>
              <div>
                <label style={labelStyle}>Brand Headline</label>
                <input
                  value={settingsForm.cardDesignConfig?.brandHeadline || ''}
                  onChange={(e) =>
                    setSettingsForm((s) => ({
                      ...s,
                      cardDesignConfig: { ...s.cardDesignConfig, brandHeadline: e.target.value },
                    }))
                  }
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Front Subtitle</label>
                <input
                  value={settingsForm.cardDesignConfig?.frontSubtitle || ''}
                  onChange={(e) =>
                    setSettingsForm((s) => ({
                      ...s,
                      cardDesignConfig: { ...s.cardDesignConfig, frontSubtitle: e.target.value },
                    }))
                  }
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Front Note</label>
                <input
                  value={settingsForm.cardDesignConfig?.frontNote || ''}
                  onChange={(e) =>
                    setSettingsForm((s) => ({
                      ...s,
                      cardDesignConfig: { ...s.cardDesignConfig, frontNote: e.target.value },
                    }))
                  }
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Website Label</label>
                <input
                  value={settingsForm.cardDesignConfig?.websiteLabel || ''}
                  onChange={(e) =>
                    setSettingsForm((s) => ({
                      ...s,
                      cardDesignConfig: { ...s.cardDesignConfig, websiteLabel: e.target.value },
                    }))
                  }
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Card Width (mm)</label>
                <input
                  type="number"
                  value={settingsForm.cardDesignConfig?.cardWidthMm ?? 90}
                  onChange={(e) =>
                    setSettingsForm((s) => ({
                      ...s,
                      cardDesignConfig: { ...s.cardDesignConfig, cardWidthMm: Number(e.target.value) },
                    }))
                  }
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Card Height (mm)</label>
                <input
                  type="number"
                  value={settingsForm.cardDesignConfig?.cardHeightMm ?? 54}
                  onChange={(e) =>
                    setSettingsForm((s) => ({
                      ...s,
                      cardDesignConfig: { ...s.cardDesignConfig, cardHeightMm: Number(e.target.value) },
                    }))
                  }
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Bleed Margin (mm)</label>
                <input
                  type="number"
                  value={settingsForm.cardDesignConfig?.bleedMm ?? 3}
                  onChange={(e) =>
                    setSettingsForm((s) => ({
                      ...s,
                      cardDesignConfig: { ...s.cardDesignConfig, bleedMm: Number(e.target.value) },
                    }))
                  }
                  style={inputStyle}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', paddingTop: '1.3rem' }}>
                <input
                  id="crop-marks-chk"
                  type="checkbox"
                  checked={Boolean(settingsForm.cardDesignConfig?.showCropMarks ?? true)}
                  onChange={(e) =>
                    setSettingsForm((s) => ({
                      ...s,
                      cardDesignConfig: { ...s.cardDesignConfig, showCropMarks: e.target.checked },
                    }))
                  }
                />
                <label htmlFor="crop-marks-chk" style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                  Include Print Crop Marks
                </label>
              </div>
            </div>

            <div>
              <button type="submit" disabled={savingSettings} className="btn-primary">
                {savingSettings ? 'Saving...' : 'Save Card Design'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 4: PROGRAM & WHATSAPP SETTINGS */}
      {subTab === 'settings' && settingsForm && (
        <form onSubmit={handleSaveSettings} style={{ display: 'grid', gap: '1.25rem' }}>
          <div style={{ ...cardBox, display: 'grid', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <h3 style={{ margin: 0, color: 'var(--forest-800)' }}>Loyalty Reward Rules</h3>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, color: 'var(--forest-800)' }}>
                <input
                  type="checkbox"
                  checked={Boolean(settingsForm.isEnabled)}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, isEnabled: e.target.checked }))}
                />
                Enable Loyalty Program
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: '0.85rem' }}>
              <div>
                <label style={labelStyle}>Reward Discount (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={settingsForm.rewardAmount}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, rewardAmount: Number(e.target.value) }))}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Minimum Cart Value (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={settingsForm.minOrderAmount}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, minOrderAmount: Number(e.target.value) }))}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Validity (Days)</label>
                <input
                  type="number"
                  min={1}
                  value={settingsForm.validityDays}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, validityDays: Number(e.target.value) }))}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Code Prefix</label>
                <input
                  value={settingsForm.codePrefix}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, codePrefix: e.target.value.toUpperCase() }))}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Min Qualifying Order (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={settingsForm.minQualifyingOrderAmount}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, minQualifyingOrderAmount: Number(e.target.value) }))}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Checkout Hold TTL (Min)</label>
                <input
                  type="number"
                  min={5}
                  value={settingsForm.reservationTtlMinutes}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, reservationTtlMinutes: Number(e.target.value) }))}
                  style={inputStyle}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.65rem', fontSize: '0.86rem' }}>
              {[
                ['firstOrderOnly', 'First eligible order only (prevent multi-order rewards)'],
                ['generateAfterDelivery', 'Generate reward only after order is Delivered'],
                ['requirePaidOrder', 'Require Paid status before generating reward'],
                ['enforceCustomerOwnership', 'Enforce customer email/mobile ownership at checkout'],
                ['allowCouponCombination', 'Allow combining with other coupons'],
                ['releaseOnCancelOrRefund', 'Restore coupon if redeemed order is cancelled/refunded'],
              ].map(([key, label]) => (
                <label key={key} style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(settingsForm[key])}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, [key]: e.target.checked }))}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            {/* Eligible Categories / Products */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border-warm)' }}>
              <div>
                <label style={labelStyle}>Eligible Categories (empty = all)</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {(categories || []).map((cat) => {
                    const selected = (settingsForm.eligibleCategories || []).includes(cat);
                    return (
                      <label key={cat} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.82rem', padding: '0.3rem 0.65rem', borderRadius: '999px', background: 'var(--bg-ivory)', border: '1px solid var(--border-warm)' }}>
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={(e) => {
                            const curr = settingsForm.eligibleCategories || [];
                            setSettingsForm((s) => ({
                              ...s,
                              eligibleCategories: e.target.checked ? [...curr, cat] : curr.filter((x) => x !== cat),
                            }));
                          }}
                        />
                        {cat}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label style={labelStyle}>Eligible Products (empty = all)</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {(products || []).map((p) => {
                    const selected = (settingsForm.eligibleProductCodes || []).includes(p.id);
                    return (
                      <label key={p.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', padding: '0.3rem 0.65rem', borderRadius: '999px', background: 'var(--bg-ivory)', border: '1px solid var(--border-warm)' }}>
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={(e) => {
                            const curr = settingsForm.eligibleProductCodes || [];
                            setSettingsForm((s) => ({
                              ...s,
                              eligibleProductCodes: e.target.checked ? [...curr, p.id] : curr.filter((x) => x !== p.id),
                            }));
                          }}
                        />
                        {p.name}
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* WhatsApp Business Cloud API Settings */}
          <div style={{ ...cardBox, display: 'grid', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <MessageCircle size={18} color="#143d29" />
                <h3 style={{ margin: 0, color: 'var(--forest-800)' }}>WhatsApp Business API Reminders</h3>
              </div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, color: 'var(--forest-800)' }}>
                <input
                  type="checkbox"
                  checked={Boolean(settingsForm.whatsappEnabled)}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, whatsappEnabled: e.target.checked }))}
                />
                Enable WhatsApp Reminders
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.85rem' }}>
              <div>
                <label style={labelStyle}>Provider</label>
                <select
                  value={settingsForm.whatsappProvider || 'meta_cloud'}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, whatsappProvider: e.target.value }))}
                  style={inputStyle}
                >
                  <option value="meta_cloud">Meta WhatsApp Cloud API (Official)</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Graph API Base URL</label>
                <input
                  value={settingsForm.whatsappApiUrl || ''}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, whatsappApiUrl: e.target.value }))}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Phone Number ID</label>
                <input
                  value={settingsForm.whatsappPhoneNumberId || ''}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, whatsappPhoneNumberId: e.target.value }))}
                  placeholder="e.g. 123456789012345"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Sender Display Number</label>
                <input
                  value={settingsForm.whatsappSenderNumber || ''}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, whatsappSenderNumber: e.target.value }))}
                  placeholder="e.g. +919825014321"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Approved Template Name</label>
                <input
                  value={settingsForm.whatsappTemplateName || ''}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, whatsappTemplateName: e.target.value }))}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Template Language</label>
                <input
                  value={settingsForm.whatsappTemplateLanguage || 'en'}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, whatsappTemplateLanguage: e.target.value }))}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>
                  Access Token {settingsForm.whatsappAccessTokenConfigured ? '(Configured ✓)' : '(Not Set)'}
                </label>
                <input
                  type="password"
                  value={tokenInputs.whatsappAccessToken}
                  onChange={(e) => setTokenInputs((t) => ({ ...t, whatsappAccessToken: e.target.value }))}
                  placeholder="Leave blank to keep existing"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>
                  App Secret {settingsForm.whatsappAppSecretConfigured ? '(Configured ✓)' : '(Optional)'}
                </label>
                <input
                  type="password"
                  value={tokenInputs.whatsappAppSecret}
                  onChange={(e) => setTokenInputs((t) => ({ ...t, whatsappAppSecret: e.target.value }))}
                  placeholder="For X-Hub-Signature-256 verification"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Webhook Verify Token</label>
                <input
                  value={settingsForm.whatsappVerifyToken || ''}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, whatsappVerifyToken: e.target.value }))}
                  placeholder="Webhook verification token"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Reminder Days Before Expiry (comma-separated)</label>
                <input
                  value={(settingsForm.whatsappReminderDaysBefore || [30, 7]).join(', ')}
                  onChange={(e) =>
                    setSettingsForm((s) => ({
                      ...s,
                      whatsappReminderDaysBefore: e.target.value
                        .split(',')
                        .map((x) => parseInt(x.trim(), 10))
                        .filter((n) => Number.isFinite(n) && n > 0),
                    }))
                  }
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Max Reminder Attempts</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={settingsForm.whatsappMaxAttempts ?? 3}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, whatsappMaxAttempts: Number(e.target.value) }))}
                  style={inputStyle}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', paddingTop: '1.3rem' }}>
                <input
                  id="wa-activation-chk"
                  type="checkbox"
                  checked={Boolean(settingsForm.whatsappSendOnActivation)}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, whatsappSendOnActivation: e.target.checked }))}
                />
                <label htmlFor="wa-activation-chk" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                  Send notification on reward activation
                </label>
              </div>
            </div>
          </div>

          {/* QR Landing Page Config */}
          <div style={{ ...cardBox, display: 'grid', gap: '0.85rem' }}>
            <h3 style={{ margin: 0, color: 'var(--forest-800)' }}>QR Landing Page Configuration</h3>
            <div>
              <label style={labelStyle}>Landing Headline</label>
              <input
                value={settingsForm.qrLandingConfig?.headline || ''}
                onChange={(e) =>
                  setSettingsForm((s) => ({
                    ...s,
                    qrLandingConfig: { ...s.qrLandingConfig, headline: e.target.value },
                  }))
                }
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Subheadline</label>
              <input
                value={settingsForm.qrLandingConfig?.subheadline || ''}
                onChange={(e) =>
                  setSettingsForm((s) => ({
                    ...s,
                    qrLandingConfig: { ...s.qrLandingConfig, subheadline: e.target.value },
                  }))
                }
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>CTA Button Label</label>
              <input
                value={settingsForm.qrLandingConfig?.ctaText || 'Shop Again'}
                onChange={(e) =>
                  setSettingsForm((s) => ({
                    ...s,
                    qrLandingConfig: { ...s.qrLandingConfig, ctaText: e.target.value },
                  }))
                }
                style={inputStyle}
              />
            </div>
          </div>

          <div>
            <button type="submit" disabled={savingSettings} className="btn-primary">
              {savingSettings ? 'Saving Settings...' : 'Save All Loyalty Settings'}
            </button>
          </div>
        </form>
      )}

      {/* MODALS */}
      <LoyaltyCardPreviewModal
        reward={previewReward}
        settings={settings}
        onClose={() => setPreviewReward(null)}
        onDownloadPdf={handleDownloadCardPdf}
      />

      {/* QR Code Modal */}
      {qrModalReward && (
        <div style={modalBackdrop} onClick={() => setQrModalReward(null)}>
          <div style={{ ...modalPanel, maxWidth: '400px', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <strong style={{ color: 'var(--forest-800)' }}>QR Code • {qrModalReward.couponCode}</strong>
              <button type="button" onClick={() => setQrModalReward(null)} style={iconBtnStyle}><X size={16} /></button>
            </div>
            <img
              src={api.getRewardQrUrl(qrModalReward.couponCode)}
              alt={qrModalReward.couponCode}
              style={{ width: '210px', height: '210px', margin: '0 auto 0.85rem', border: '1px solid var(--border-warm)', borderRadius: '12px', padding: '8px', background: '#fff' }}
            />
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-500)', wordBreak: 'break-all', marginBottom: '1rem' }}>
              {qrModalReward.landingUrl}
            </div>
            <button type="button" onClick={() => handleDownloadCardPdf(qrModalReward, true)} className="btn-primary" style={{ width: '100%' }}>
              <Download size={15} /> Download Print-Ready Card PDF
            </button>
          </div>
        </div>
      )}

      {/* Extend Expiry Modal */}
      {extendModal.reward && (
        <div style={modalBackdrop} onClick={() => setExtendModal({ reward: null, days: 30 })}>
          <form onSubmit={handleExtendExpiry} style={{ ...modalPanel, maxWidth: '400px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 0.5rem', color: 'var(--forest-800)' }}>
              Extend Expiry — {extendModal.reward.couponCode}
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-700)', marginTop: 0 }}>
              Add days to this reward&apos;s expiry date (automatically re-activates expired coupons).
            </p>
            <label style={labelStyle}>Days to Add</label>
            <input
              type="number"
              min={1}
              max={365}
              required
              value={extendModal.days}
              onChange={(e) => setExtendModal((m) => ({ ...m, days: e.target.value }))}
              style={{ ...inputStyle, marginBottom: '1rem' }}
            />
            <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => setExtendModal({ reward: null, days: 30 })} className="btn-outline">Cancel</button>
              <button type="submit" className="btn-primary">Extend Expiry</button>
            </div>
          </form>
        </div>
      )}

      {/* Destructive Confirmation Modal */}
      {confirmAction && (
        <div style={modalBackdrop} onClick={() => setConfirmAction(null)}>
          <div style={{ ...modalPanel, maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 0.5rem', color: 'var(--forest-800)', textTransform: 'capitalize' }}>
              {confirmAction.type} Reward {confirmAction.reward.couponCode}?
            </h3>
            <p style={{ fontSize: '0.86rem', color: 'var(--ink-700)', marginTop: 0 }}>
              {confirmAction.type === 'cancel'
                ? 'Cancelling permanently prevents this reward coupon from being redeemed.'
                : confirmAction.type === 'disable'
                ? 'Disabling temporarily prevents this coupon from being applied at checkout.'
                : 'Re-enabling allows the customer to redeem this coupon before expiry.'}
            </p>
            <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
              <button type="button" onClick={() => setConfirmAction(null)} className="btn-outline">Back</button>
              <button type="button" onClick={handleConfirmDestructive} className="btn-primary">
                Confirm {confirmAction.type}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail & Audit Log Modal */}
      {detailData && (
        <div style={modalBackdrop} onClick={() => setDetailData(null)}>
          <div style={{ ...modalPanel, maxWidth: '720px', maxHeight: '90vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <h3 style={{ margin: 0, color: 'var(--forest-800)' }}>
                  Reward Details • {detailData.reward?.couponCode}
                </h3>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-500)' }}>{detailData.reward?.rewardUid}</div>
              </div>
              <button type="button" onClick={() => setDetailData(null)} style={iconBtnStyle}><X size={16} /></button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.84rem', padding: '0.9rem', borderRadius: '12px', background: 'var(--bg-ivory)', marginBottom: '1rem' }}>
              <div><strong>Customer:</strong> {detailData.reward?.customerName}</div>
              <div><strong>Status:</strong> {detailData.reward?.status?.toUpperCase()}</div>
              <div><strong>Email:</strong> {detailData.reward?.customerEmail || '—'}</div>
              <div><strong>Mobile:</strong> {detailData.reward?.customerPhone || '—'}</div>
              <div><strong>Original Order:</strong> #{detailData.reward?.originalOrderNumber}</div>
              <div><strong>Redeemed Order:</strong> {detailData.reward?.redeemedOrderNumber ? `#${detailData.reward.redeemedOrderNumber}` : '—'}</div>
            </div>

            <h4 style={{ margin: '0 0 0.5rem', color: 'var(--forest-800)' }}>Redemption &amp; Audit Logs</h4>
            <div style={{ display: 'grid', gap: '0.45rem', marginBottom: '1rem', fontSize: '0.8rem' }}>
              {(detailData.redemptionLogs || []).map((log) => (
                <div key={log.id} style={{ padding: '0.55rem 0.75rem', borderRadius: '10px', border: '1px solid var(--border-warm)', display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span>
                    <strong style={{ textTransform: 'uppercase' }}>{log.action}</strong> by {log.actorType}
                    {log.orderNumber ? ` (Order #${log.orderNumber})` : ''}
                  </span>
                  <span style={{ color: 'var(--ink-500)' }}>{log.createdAt ? new Date(log.createdAt).toLocaleString('en-IN') : ''}</span>
                </div>
              ))}
            </div>

            <h4 style={{ margin: '0 0 0.5rem', color: 'var(--forest-800)' }}>WhatsApp Notification Logs</h4>
            {(detailData.notificationLogs || []).length === 0 ? (
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-500)' }}>No WhatsApp notifications triggered yet.</div>
            ) : (
              <div style={{ display: 'grid', gap: '0.45rem', fontSize: '0.8rem' }}>
                {detailData.notificationLogs.map((nl) => (
                  <div key={nl.id} style={{ padding: '0.55rem 0.75rem', borderRadius: '10px', border: '1px solid var(--border-warm)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                      <span>{nl.notificationType} • {nl.status?.toUpperCase()}</span>
                      <span style={{ fontWeight: 400, color: 'var(--ink-500)' }}>{nl.createdAt ? new Date(nl.createdAt).toLocaleString('en-IN') : ''}</span>
                    </div>
                    {nl.errorMessage && <div style={{ color: '#9c2b2b', marginTop: '0.2rem' }}>{nl.errorMessage}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const iconBtnStyle = {
  border: '1px solid var(--border-warm)',
  background: '#fffdf8',
  borderRadius: '8px',
  padding: '0.35rem 0.45rem',
  color: 'var(--forest-800)',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const modalBackdrop = {
  position: 'fixed',
  inset: 0,
  zIndex: 130,
  background: 'rgba(14, 44, 29, 0.58)',
  backdropFilter: 'blur(4px)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '1rem',
};

const modalPanel = {
  width: '100%',
  borderRadius: '20px',
  background: '#fffdf8',
  border: '1px solid var(--border-warm)',
  padding: '1.35rem',
  boxShadow: '0 24px 60px rgba(0,0,0,0.28)',
};
