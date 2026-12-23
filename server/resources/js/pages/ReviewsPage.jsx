import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Star,
  ShieldCheck,
  CheckCircle2,
  Send,
  Search,
  MapPin,
  PackageCheck,
} from 'lucide-react';
import { api } from '../api/client';
import { useProducts } from '../hooks/useProducts';
import SeoHead from '../components/SeoHead';

function StarRow({ rating, size = 16, interactive = false, onSelect }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= rating;
        return (
          <button
            key={star}
            type="button"
            disabled={!interactive}
            onClick={() => interactive && onSelect && onSelect(star)}
            aria-label={interactive ? `Rate ${star} stars` : undefined}
            style={{
              background: 'transparent',
              border: 'none',
              padding: interactive ? '2px' : 0,
              cursor: interactive ? 'pointer' : 'default',
              display: 'inline-flex',
              alignItems: 'center',
            }}
          >
            <Star
              size={size}
              fill={filled ? '#e5a93b' : 'transparent'}
              color={filled ? '#e5a93b' : '#c8bca6'}
            />
          </button>
        );
      })}
    </div>
  );
}

export default function ReviewsPage() {
  const [searchParams] = useSearchParams();
  const initialOrder = searchParams.get('order') || '';
  const initialProduct = searchParams.get('product') || '';
  const { products = [] } = useProducts();

  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState({
    totalCount: 0,
    averageRating: 4.9,
    breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [filterProduct, setFilterProduct] = useState('All');

  // Order lookup state
  const [orderInput, setOrderInput] = useState(initialOrder);
  const [verifiedOrder, setVerifiedOrder] = useState(null);
  const [orderLookupError, setOrderLookupError] = useState('');
  const [lookingUpOrder, setLookingUpOrder] = useState(false);

  // Form state
  const [form, setForm] = useState({
    customerName: '',
    city: '',
    productCode: initialProduct,
    rating: 5,
    title: '',
    comment: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const loadReviews = useCallback(async (productCode = '') => {
    setLoading(true);
    try {
      const data = await api.getReviews(productCode ? { productCode } : {});
      setReviews(Array.isArray(data.reviews) ? data.reviews : []);
      setStats({
        totalCount: data.totalCount ?? 0,
        averageRating: data.averageRating ?? 4.9,
        breakdown: data.breakdown ?? { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      });
    } catch {
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const lookupOrder = useCallback(async (orderNum) => {
    const trimmed = String(orderNum || '').trim();
    if (!trimmed) {
      setVerifiedOrder(null);
      setOrderLookupError('');
      return;
    }
    setLookingUpOrder(true);
    setOrderLookupError('');
    try {
      const data = await api.getOrderForReview(trimmed);
      setVerifiedOrder(data);
      const firstItem = data.order?.items?.[0];
      setForm((prev) => ({
        ...prev,
        customerName: prev.customerName || data.order?.customerName || '',
        city: prev.city || data.order?.city || '',
        productCode: prev.productCode || firstItem?.productId || '',
      }));
    } catch (err) {
      setVerifiedOrder(null);
      setOrderLookupError(err.message || 'Order not found');
    } finally {
      setLookingUpOrder(false);
    }
  }, []);

  useEffect(() => {
    loadReviews(filterProduct === 'All' ? '' : filterProduct);
  }, [filterProduct, loadReviews]);

  useEffect(() => {
    if (initialOrder) {
      lookupOrder(initialOrder);
    }
  }, [initialOrder, lookupOrder]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError('');
    setSubmittedSuccess(false);

    const selectedProduct = products.find((p) => p.id === form.productCode);

    try {
      await api.submitReview({
        orderNumber: verifiedOrder?.order?.orderNumber || orderInput.trim() || undefined,
        productCode: form.productCode || undefined,
        productName: selectedProduct?.name || undefined,
        customerName: form.customerName.trim(),
        city: form.city.trim(),
        rating: form.rating,
        title: form.title.trim(),
        comment: form.comment.trim(),
      });
      setSubmittedSuccess(true);
      setForm((prev) => ({ ...prev, title: '', comment: '', rating: 5 }));
      await loadReviews(filterProduct === 'All' ? '' : filterProduct);
      if (verifiedOrder?.order?.orderNumber) {
        await lookupOrder(verifiedOrder.order.orderNumber);
      }
    } catch (err) {
      setSubmitError(err.message || 'Unable to submit review. Please try again.');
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
        title="Customer Reviews — Pure Desi Ghee & A2 Cow Ghee Stories"
        description="Read verified customer reviews for Pure Desi ghee, desi cow ghee, and A2 Gir Cow Bilona Ghee or share feedback on your order."
        path="/reviews"
      />
      <div className="container">
        {/* Header */}
        <div style={{ textAlign: 'center', maxWidth: '700px', margin: '0 auto 2.5rem' }}>
          <span className="eyebrow">Verified Kitchen Feedback</span>
          <h1 className="section-title" style={{ fontSize: 'clamp(2.2rem, 4vw, 3.2rem)' }}>
            Customer Reviews &amp; Bilona Stories
          </h1>
          <p className="section-subtitle" style={{ margin: '0 auto' }}>
            Real experiences from Indian families cooking with Pure देसी A2 Gir Cow Ghee.
            Completed an order? Share your feedback below.
          </p>
        </div>

        {/* Top Grid: Rating Summary + Write a Review Form */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
            gap: '2rem',
            alignItems: 'start',
            marginBottom: '3.2rem',
          }}
        >
          {/* Left: Summary Card + Order Verification */}
          <div style={{ display: 'grid', gap: '1.5rem' }}>
            <div
              style={{
                padding: '1.8rem',
                borderRadius: '24px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-warm)',
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.2rem', marginBottom: '1.3rem' }}>
                <div
                  style={{
                    fontSize: '3rem',
                    fontWeight: 800,
                    color: 'var(--forest-800)',
                    lineHeight: 1,
                  }}
                >
                  {stats.averageRating}
                </div>
                <div>
                  <StarRow rating={Math.round(stats.averageRating)} size={20} />
                  <div style={{ fontSize: '0.86rem', color: 'var(--ink-500)', marginTop: '0.3rem' }}>
                    Based on {stats.totalCount} {stats.totalCount === 1 ? 'review' : 'reviews'}
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gap: '0.5rem' }}>
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = stats.breakdown?.[star] ?? 0;
                  const pct = stats.totalCount > 0 ? Math.round((count / stats.totalCount) * 100) : 0;
                  return (
                    <div
                      key={star}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', fontSize: '0.84rem' }}
                    >
                      <span style={{ width: '42px', fontWeight: 600, color: 'var(--forest-800)' }}>
                        {star} ★
                      </span>
                      <div
                        style={{
                          flex: 1,
                          height: '8px',
                          borderRadius: '999px',
                          background: 'var(--bg-parchment)',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${pct}%`,
                            height: '100%',
                            background: 'var(--gold-500)',
                            borderRadius: '999px',
                          }}
                        />
                      </div>
                      <span style={{ width: '32px', textAlign: 'right', color: 'var(--ink-500)' }}>
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Order Lookup Box */}
            <div
              style={{
                padding: '1.5rem',
                borderRadius: '22px',
                background: 'var(--bg-parchment)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <PackageCheck size={18} color="#143d29" />
                <h3 style={{ margin: 0, fontSize: '1.08rem', color: 'var(--forest-800)' }}>
                  Review a Completed Order
                </h3>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--ink-700)', margin: '0 0 0.9rem' }}>
                Enter your Order Number (e.g. <code>PD-123456</code>) to verify your purchase and
                unlock the Verified Purchase badge.
              </p>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  type="text"
                  value={orderInput}
                  onChange={(e) => setOrderInput(e.target.value)}
                  placeholder="Order Number (e.g. PD-123456)"
                  style={{
                    flex: 1,
                    padding: '0.65rem 0.9rem',
                    borderRadius: '12px',
                    border: '1px solid var(--border-warm)',
                    background: 'var(--bg-ivory)',
                    fontSize: '0.9rem',
                  }}
                />
                <button
                  type="button"
                  onClick={() => lookupOrder(orderInput)}
                  disabled={lookingUpOrder}
                  className="btn-outline"
                  style={{ padding: '0.65rem 1rem', fontSize: '0.85rem' }}
                >
                  <Search size={15} /> {lookingUpOrder ? '...' : 'Verify'}
                </button>
              </div>

              {orderLookupError && (
                <div style={{ marginTop: '0.6rem', fontSize: '0.82rem', color: '#9c2b2b', fontWeight: 600 }}>
                  {orderLookupError}
                </div>
              )}

              {verifiedOrder?.order && (
                <div
                  style={{
                    marginTop: '0.85rem',
                    padding: '0.75rem 0.9rem',
                    borderRadius: '12px',
                    background: '#e7f4ec',
                    color: '#143d29',
                    fontSize: '0.84rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                  }}
                >
                  <ShieldCheck size={16} />
                  <span>
                    Verified Order <strong>#{verifiedOrder.order.orderNumber}</strong> (
                    {verifiedOrder.order.orderStatus})
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right: Write a Review Form */}
          <div
            style={{
              padding: '2rem',
              borderRadius: '26px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-warm)',
              boxShadow: 'var(--shadow-soft)',
            }}
          >
            <h2 style={{ margin: '0 0 0.4rem', fontSize: '1.65rem', color: 'var(--forest-800)' }}>
              Write a Review
            </h2>
            <p style={{ margin: '0 0 1.25rem', fontSize: '0.88rem', color: 'var(--ink-500)' }}>
              Your honest review helps other families choose pure Bilona ghee.
            </p>

            {submittedSuccess && (
              <div
                style={{
                  marginBottom: '1.1rem',
                  padding: '0.9rem 1rem',
                  borderRadius: '14px',
                  background: '#e7f4ec',
                  color: '#143d29',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  fontSize: '0.9rem',
                  fontWeight: 600,
                }}
              >
                <CheckCircle2 size={18} />
                <span>Dhanyavaad! Your review is now live on the website.</span>
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Your Rating
                </label>
                <StarRow
                  rating={form.rating}
                  size={28}
                  interactive
                  onSelect={(star) => setForm((prev) => ({ ...prev, rating: star }))}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.85rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.customerName}
                    onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                    placeholder="e.g. Meera Sharma"
                    style={{
                      width: '100%',
                      padding: '0.72rem 0.95rem',
                      borderRadius: '12px',
                      border: '1px solid var(--border-warm)',
                      background: 'var(--bg-ivory)',
                      fontSize: '0.92rem',
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                    City
                  </label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="e.g. Ahmedabad"
                    style={{
                      width: '100%',
                      padding: '0.72rem 0.95rem',
                      borderRadius: '12px',
                      border: '1px solid var(--border-warm)',
                      background: 'var(--bg-ivory)',
                      fontSize: '0.92rem',
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Product Purchased
                </label>
                <select
                  value={form.productCode}
                  onChange={(e) => setForm({ ...form, productCode: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.72rem 0.95rem',
                    borderRadius: '12px',
                    border: '1px solid var(--border-warm)',
                    background: 'var(--bg-ivory)',
                    fontSize: '0.92rem',
                  }}
                >
                  <option value="">General Store Experience</option>
                  {(verifiedOrder?.order?.items?.length
                    ? verifiedOrder.order.items.map((item) => ({
                        id: item.productId,
                        name: `${item.name} (${item.size})`,
                      }))
                    : products
                  ).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Review Headline
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Authentic danedar texture and rich aroma!"
                  style={{
                    width: '100%',
                    padding: '0.72rem 0.95rem',
                    borderRadius: '12px',
                    border: '1px solid var(--border-warm)',
                    background: 'var(--bg-ivory)',
                    fontSize: '0.92rem',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Your Review *
                </label>
                <textarea
                  rows={4}
                  required
                  value={form.comment}
                  onChange={(e) => setForm({ ...form, comment: e.target.value })}
                  placeholder="How did you like the aroma, taste, and packaging?"
                  style={{
                    width: '100%',
                    padding: '0.72rem 0.95rem',
                    borderRadius: '12px',
                    border: '1px solid var(--border-warm)',
                    background: 'var(--bg-ivory)',
                    fontSize: '0.92rem',
                    resize: 'vertical',
                  }}
                />
              </div>

              {submitError && (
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
                  {submitError}
                </div>
              )}

              <button type="submit" disabled={submitting} className="btn-primary">
                <Send size={16} /> {submitting ? 'Submitting Review...' : 'Submit Review'}
              </button>
            </form>
          </div>
        </div>

        {/* Filter Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', marginBottom: '1.8rem' }}>
          <button
            type="button"
            onClick={() => setFilterProduct('All')}
            style={{
              padding: '0.5rem 1rem',
              borderRadius: '999px',
              border: filterProduct === 'All' ? '1.5px solid var(--forest-800)' : '1px solid var(--border-warm)',
              background: filterProduct === 'All' ? 'var(--forest-800)' : 'var(--bg-card)',
              color: filterProduct === 'All' ? '#fffdf8' : 'var(--ink-700)',
              fontWeight: filterProduct === 'All' ? 700 : 500,
              fontSize: '0.84rem',
            }}
          >
            All Reviews
          </button>
          {products.map((p) => {
            const active = filterProduct === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setFilterProduct(p.id)}
                style={{
                  padding: '0.5rem 1rem',
                  borderRadius: '999px',
                  border: active ? '1.5px solid var(--forest-800)' : '1px solid var(--border-warm)',
                  background: active ? 'var(--forest-800)' : 'var(--bg-card)',
                  color: active ? '#fffdf8' : 'var(--ink-700)',
                  fontWeight: active ? 700 : 500,
                  fontSize: '0.84rem',
                }}
              >
                {p.name}
              </button>
            );
          })}
        </div>

        {/* Reviews Grid */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--ink-500)' }}>
            Loading customer reviews...
          </div>
        ) : reviews.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '3rem 1.5rem',
              borderRadius: '24px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-warm)',
            }}
          >
            <h3 style={{ margin: '0 0 0.5rem', color: 'var(--forest-800)' }}>
              Be the First to Review!
            </h3>
            <p style={{ color: 'var(--ink-500)', margin: '0 0 1.2rem' }}>
              No reviews yet for this selection. Share your Pure देसी kitchen experience above.
            </p>
            <Link to="/shop" className="btn-outline">
              Explore Pure देसी Ghee
            </Link>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
              gap: '1.4rem',
            }}
          >
            {reviews.map((rev) => (
              <motion.div
                key={rev.id}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                style={{
                  padding: '1.5rem',
                  borderRadius: '22px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-warm)',
                  boxShadow: 'var(--shadow-soft)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                  <StarRow rating={rev.rating} size={16} />
                  {rev.isVerifiedPurchase && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '0.22rem 0.55rem',
                        borderRadius: '999px',
                        background: '#e7f4ec',
                        color: '#143d29',
                      }}
                    >
                      <ShieldCheck size={12} /> Verified Purchase
                    </span>
                  )}
                </div>

                {rev.title && (
                  <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--forest-800)' }}>
                    {rev.title}
                  </h3>
                )}

                <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink-700)', lineHeight: 1.6, flex: 1 }}>
                  “{rev.comment}”
                </p>

                {rev.productName && (
                  <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--gold-600)' }}>
                    Product: {rev.productName}
                  </div>
                )}

                <div
                  style={{
                    paddingTop: '0.75rem',
                    borderTop: '1px solid var(--border-warm)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '0.82rem',
                    color: 'var(--ink-500)',
                  }}
                >
                  <span style={{ fontWeight: 700, color: 'var(--forest-800)' }}>
                    {rev.customerName}
                    {rev.city ? (
                      <span style={{ fontWeight: 400, color: 'var(--ink-500)' }}>
                        {' '}
                        • <MapPin size={11} style={{ display: 'inline', verticalAlign: 'middle' }} /> {rev.city}
                      </span>
                    ) : null}
                  </span>
                  <span>
                    {rev.createdAt
                      ? new Date(rev.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })
                      : ''}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
