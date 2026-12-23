import { useState } from 'react';
import { MessageCircle, ExternalLink, Copy, Check, CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { api } from '../api/client';
import { cardBox, inputStyle, labelStyle } from './adminStyles';

export default function ManualWhatsAppModal({ draft, onClose, onMarkedSent, notify }) {
  const log = draft?.log;
  const [messageText, setMessageText] = useState(log?.renderedPreview || '');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!log) return null;

  const digits = String(log.phoneNumber || '').replace(/\D+/g, '');
  const waUrl = digits
    ? `https://wa.me/${digits}?text=${encodeURIComponent(messageText)}`
    : '';

  const handleCopy = () => {
    navigator.clipboard?.writeText(messageText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleMarkSent = async () => {
    setBusy(true);
    try {
      const res = await api.markAdminWhatsAppLogSent(log._id);
      notify?.('Marked WhatsApp message as sent!');
      onMarkedSent?.(res.log);
      onClose();
    } catch (err) {
      notify?.(err.message, true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(14, 44, 29, 0.55)',
        zIndex: 140,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
      onClick={onClose}
    >
      <div
        style={{ ...cardBox, width: 'min(540px, 100%)', display: 'grid', gap: '0.9rem' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--forest-800)', fontWeight: 700, fontSize: '1.08rem' }}>
            <MessageCircle size={19} color="#143d29" />
            <span>Manual WhatsApp Send (Free — No Plan Needed)</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: 'var(--ink-500)', display: 'inline-flex' }}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ fontSize: '0.84rem', color: 'var(--ink-700)', display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          <span><strong>Customer:</strong> {log.customerName || 'Customer'}</span>
          <span><strong>Mobile:</strong> +{digits || 'Missing'}</span>
          {log.orderNumber && <span><strong>Order:</strong> #{log.orderNumber}</span>}
        </div>

        {draft?.consentAllowed === false && (
          <div
            style={{
              padding: '0.65rem 0.85rem',
              borderRadius: '10px',
              background: '#fff3cd',
              color: '#856404',
              fontSize: '0.8rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
            }}
          >
            <AlertTriangle size={16} />
            <span>{draft.consentReason || 'Customer has not opted in to marketing WhatsApp messages.'}</span>
          </div>
        )}

        <div>
          <label style={labelStyle}>Pre-filled WhatsApp Message (Editable before opening WhatsApp)</label>
          <textarea
            rows={7}
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            style={inputStyle}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-primary"
                style={{ padding: '0.58rem 1.05rem', fontSize: '0.84rem' }}
              >
                <ExternalLink size={15} /> Open in WhatsApp
              </a>
            )}
            <button
              type="button"
              onClick={handleCopy}
              className="btn-outline"
              style={{ padding: '0.55rem 0.95rem', fontSize: '0.84rem' }}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Copied!' : 'Copy Message'}
            </button>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleMarkSent}
            className="btn-gold"
            style={{ padding: '0.58rem 1.05rem', fontSize: '0.84rem' }}
          >
            <CheckCircle2 size={15} /> {busy ? 'Saving...' : 'Mark as Sent'}
          </button>
        </div>
      </div>
    </div>
  );
}
