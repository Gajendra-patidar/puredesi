import { Star, Trash2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { api } from '../api/client';
import { cardBox } from './adminStyles';

const btnSecondary = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.35rem',
  padding: '0.4rem 0.75rem',
  borderRadius: '10px',
  border: '1px solid #d5c8b0',
  background: '#fffdf8',
  color: '#143d29',
  fontSize: '0.8rem',
  fontWeight: 600,
  cursor: 'pointer',
};

const btnDanger = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '0.4rem 0.65rem',
  borderRadius: '10px',
  border: '1px solid #f0c2c2',
  background: '#fdecec',
  color: '#9c2b2b',
  cursor: 'pointer',
};

export default function AdminReviews({ reviews, onRefresh, notify }) {
  const handleToggleApproval = async (rev) => {
    try {
      await api.updateReviewApproval(rev.id, !rev.isApproved);
      notify(rev.isApproved ? 'Review hidden from storefront' : 'Review approved & published');
      onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this review permanently?')) return;
    try {
      await api.deleteReview(id);
      notify('Review deleted');
      onRefresh();
    } catch (err) {
      notify(err.message, true);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <div style={cardBox}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', color: '#143d29' }}>
              Customer Reviews ({reviews.length})
            </h2>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.84rem', color: '#6e6659' }}>
              Approve, hide, or remove customer reviews submitted on the website or after order completion.
            </p>
          </div>
        </div>

        {reviews.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#6e6659', fontSize: '0.9rem' }}>
            No customer reviews submitted yet.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '0.85rem' }}>
            {reviews.map((rev) => (
              <div
                key={rev.id}
                style={{
                  padding: '1rem 1.15rem',
                  borderRadius: '14px',
                  border: '1px solid #e4d8c1',
                  background: rev.isApproved ? '#fffdf8' : '#f8f4eb',
                  display: 'grid',
                  gap: '0.5rem',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.75rem', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <strong style={{ color: '#143d29' }}>{rev.customerName}</strong>
                    {rev.city && <span style={{ fontSize: '0.82rem', color: '#6e6659' }}>({rev.city})</span>}
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', color: '#c88a1e', fontWeight: 700, fontSize: '0.85rem' }}>
                      <Star size={14} fill="#e5a93b" color="#e5a93b" /> {rev.rating}/5
                    </span>
                    {rev.isVerifiedPurchase && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          padding: '0.18rem 0.5rem',
                          borderRadius: '999px',
                          background: '#e7f4ec',
                          color: '#143d29',
                        }}
                      >
                        <ShieldCheck size={12} /> Order #{rev.orderNumber}
                      </span>
                    )}
                    {!rev.isApproved && (
                      <span
                        style={{
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          padding: '0.18rem 0.5rem',
                          borderRadius: '999px',
                          background: '#fdecec',
                          color: '#9c2b2b',
                        }}
                      >
                        Hidden
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={() => handleToggleApproval(rev)}
                      style={btnSecondary}
                    >
                      {rev.isApproved ? <EyeOff size={14} /> : <Eye size={14} />}
                      {rev.isApproved ? 'Hide' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(rev.id)}
                      style={btnDanger}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {rev.productName && (
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#9c4a2b' }}>
                    Product: {rev.productName}
                  </div>
                )}

                {rev.title && (
                  <div style={{ fontWeight: 700, fontSize: '0.94rem', color: '#143d29' }}>
                    {rev.title}
                  </div>
                )}

                <div style={{ fontSize: '0.88rem', color: '#3b352c', lineHeight: 1.5 }}>
                  {rev.comment}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
