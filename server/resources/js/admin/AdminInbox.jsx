import { useState, useMemo } from 'react';
import { MessageSquare, Mail, Trash2, Download, Search } from 'lucide-react';
import { api } from '../api/client';
import { cardBox, inputStyle, STATUS_COLORS } from './adminStyles';

export default function AdminInbox({ inquiries, subscribers, onRefresh, notify }) {
  const [subTab, setSubTab] = useState('inquiries');
  const [search, setSearch] = useState('');

  const filteredInquiries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inquiries.filter(
      (i) =>
        !q ||
        i.name?.toLowerCase().includes(q) ||
        i.email?.toLowerCase().includes(q) ||
        i.topic?.toLowerCase().includes(q) ||
        i.message?.toLowerCase().includes(q)
    );
  }, [inquiries, search]);

  const filteredSubscribers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscribers.filter((s) => !q || s.email?.toLowerCase().includes(q));
  }, [subscribers, search]);

  const handleInquiryStatus = async (id, status) => {
    try {
      await api.updateInquiryStatus(id, status);
      notify('Inquiry status updated');
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleDeleteInquiry = async (id) => {
    if (!window.confirm('Delete this inquiry?')) return;
    try {
      await api.deleteInquiry(id);
      notify('Inquiry deleted');
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleDeleteSubscriber = async (id) => {
    if (!window.confirm('Remove this subscriber?')) return;
    try {
      await api.deleteSubscriber(id);
      notify('Subscriber removed');
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleExportCsv = () => {
    const rows = ['email,source,subscribedAt', ...subscribers.map((s) => `${s.email},${s.source || 'footer'},${s.createdAt}`)];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'puredesi-subscribers.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'grid', gap: '1.15rem' }}>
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
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setSubTab('inquiries')}
            style={{
              padding: '0.52rem 1rem',
              borderRadius: '999px',
              border: subTab === 'inquiries' ? '1.5px solid var(--forest-800)' : '1px solid var(--border-warm)',
              background: subTab === 'inquiries' ? 'var(--forest-800)' : '#fffdf8',
              color: subTab === 'inquiries' ? '#fff' : 'var(--ink-700)',
              fontWeight: 700,
              fontSize: '0.82rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <MessageSquare size={15} /> Inquiries ({inquiries.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('subscribers')}
            style={{
              padding: '0.52rem 1rem',
              borderRadius: '999px',
              border: subTab === 'subscribers' ? '1.5px solid var(--forest-800)' : '1px solid var(--border-warm)',
              background: subTab === 'subscribers' ? 'var(--forest-800)' : '#fffdf8',
              color: subTab === 'subscribers' ? '#fff' : 'var(--ink-700)',
              fontWeight: 700,
              fontSize: '0.82rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <Mail size={15} /> Newsletter Subscribers ({subscribers.length})
          </button>
        </div>

        <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', flex: '1 1 240px', maxWidth: '380px' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search
              size={15}
              color="#6e6659"
              style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search inbox..."
              style={{ ...inputStyle, paddingLeft: '2.1rem' }}
            />
          </div>
          {subTab === 'subscribers' && subscribers.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="btn-outline"
              style={{ padding: '0.55rem 0.9rem', fontSize: '0.78rem' }}
            >
              <Download size={14} /> CSV
            </button>
          )}
        </div>
      </div>

      {subTab === 'inquiries' ? (
        filteredInquiries.length === 0 ? (
          <div style={cardBox}>No inquiries found.</div>
        ) : (
          <div style={{ display: 'grid', gap: '0.9rem' }}>
            {filteredInquiries.map((inq) => {
              const st = STATUS_COLORS[inq.status] || STATUS_COLORS.new;
              return (
                <div key={inq._id} style={cardBox}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
                    <div>
                      <strong style={{ color: 'var(--forest-800)' }}>{inq.name}</strong>{' '}
                      <span style={{ color: 'var(--ink-500)', fontSize: '0.86rem' }}>({inq.email})</span>
                      <div style={{ fontSize: '0.76rem', color: 'var(--gold-600)', fontWeight: 700, marginTop: '0.2rem' }}>
                        {inq.topic} • {new Date(inq.createdAt).toLocaleString('en-IN')}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <select
                        value={inq.status}
                        onChange={(e) => handleInquiryStatus(inq._id, e.target.value)}
                        style={{
                          padding: '0.32rem 0.7rem',
                          borderRadius: '999px',
                          border: '1px solid var(--border-warm)',
                          background: st.bg,
                          color: st.text,
                          fontWeight: 700,
                          fontSize: '0.76rem',
                        }}
                      >
                        <option value="new">new</option>
                        <option value="reviewed">reviewed</option>
                        <option value="resolved">resolved</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleDeleteInquiry(inq._id)}
                        style={{
                          background: '#fdecec',
                          border: 'none',
                          color: '#9c2b2b',
                          borderRadius: '9px',
                          padding: '0.4rem 0.6rem',
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <p style={{ margin: '0.65rem 0 0', fontSize: '0.9rem', color: 'var(--ink-700)', lineHeight: 1.55 }}>
                    {inq.message}
                  </p>
                </div>
              );
            })}
          </div>
        )
      ) : filteredSubscribers.length === 0 ? (
        <div style={cardBox}>No newsletter subscribers yet.</div>
      ) : (
        <div style={{ display: 'grid', gap: '0.65rem' }}>
          {filteredSubscribers.map((sub) => (
            <div
              key={sub._id}
              style={{
                ...cardBox,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem',
              }}
            >
              <div>
                <strong style={{ color: 'var(--forest-800)' }}>{sub.email}</strong>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-500)' }}>
                  Source: {sub.source || 'footer'} • Joined {new Date(sub.createdAt).toLocaleDateString('en-IN')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteSubscriber(sub._id)}
                style={{
                  background: '#fdecec',
                  border: 'none',
                  color: '#9c2b2b',
                  borderRadius: '9px',
                  padding: '0.45rem 0.65rem',
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
