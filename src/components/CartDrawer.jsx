import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Plus, Minus, Trash2, ShoppingBag, Truck } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useSiteSettings } from '../context/SiteSettingsContext';

export default function CartDrawer() {
  const { items, isOpen, setIsOpen, updateQty, removeItem, subtotal, totalSavings } = useCart();
  const { settings } = useSiteSettings();
  const navigate = useNavigate();

  const freeShippingThreshold = Number(settings.freeShippingThreshold ?? 999);
  const remaining = Math.max(0, freeShippingThreshold - subtotal);
  const progressPct =
    freeShippingThreshold > 0
      ? Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100))
      : 100;

  const handleCheckout = () => {
    setIsOpen(false);
    navigate('/checkout');
  };

  const closeDrawer = () => {
    setIsOpen(false);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeDrawer}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(14, 44, 29, 0.45)',
              backdropFilter: 'blur(4px)',
              zIndex: 90,
            }}
          />

          {/* Drawer Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            style={{
              position: 'fixed',
              top: 0,
              right: 0,
              bottom: 0,
              width: 'min(430px, 100vw)',
              background: 'var(--bg-ivory)',
              zIndex: 100,
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '-12px 0 40px rgba(0,0,0,0.18)',
            }}
          >
            {/* Header */}
            <div
              style={{
                padding: '1.2rem 1.4rem',
                borderBottom: '1px solid var(--border-warm)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'var(--bg-card)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <ShoppingBag size={20} color="#143d29" />
                <h3 style={{ margin: 0, fontSize: '1.45rem', color: 'var(--forest-800)' }}>
                  Your Pure देसी Basket
                </h3>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close cart"
                style={{
                  background: 'var(--bg-parchment)',
                  border: 'none',
                  borderRadius: '999px',
                  width: '34px',
                  height: '34px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--forest-800)',
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Free shipping progress */}
            <div
              style={{
                padding: '0.85rem 1.4rem',
                background: 'var(--bg-parchment)',
                borderBottom: '1px solid var(--border-warm)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  color: 'var(--forest-800)',
                  marginBottom: '0.45rem',
                }}
              >
                <Truck size={15} color="#b07314" />
                {remaining === 0 ? (
                  <span>Unlocked FREE Pan-India Glass-Safe Delivery!</span>
                ) : (
                  <span>Add ₹{remaining} more for FREE Pan-India Delivery</span>
                )}
              </div>
              <div
                style={{
                  height: '6px',
                  borderRadius: '99px',
                  background: 'rgba(20, 61, 41, 0.12)',
                  overflow: 'hidden',
                }}
              >
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPct}%` }}
                  style={{
                    height: '100%',
                    background: 'linear-gradient(90deg, var(--gold-500), var(--forest-800))',
                  }}
                />
              </div>
            </div>

            {/* Cart Body */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '1.2rem 1.4rem' }}>
              {items.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--ink-500)' }}>
                  <ShoppingBag size={44} style={{ margin: '0 auto 0.9rem', opacity: 0.45 }} />
                  <p style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--ink-700)' }}>
                    Your dairy basket is empty
                  </p>
                  <p style={{ fontSize: '0.88rem' }}>
                    Explore our hand-churned A2 Gir Cow Ghee, Desi Makhan & Ayurvedic blends.
                  </p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {items.map((item) => (
                    <motion.div
                      layout
                      key={`${item.productId}-${item.size}`}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 40 }}
                      style={{
                        display: 'flex',
                        gap: '0.9rem',
                        padding: '0.85rem',
                        borderRadius: '16px',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-warm)',
                      }}
                    >
                      <img
                        src={item.image}
                        alt={item.name}
                        style={{
                          width: '74px',
                          height: '74px',
                          borderRadius: '12px',
                          objectFit: 'cover',
                          flexShrink: 0,
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: '0.92rem',
                            color: 'var(--forest-800)',
                            lineHeight: 1.25,
                          }}
                        >
                          {item.name}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-500)', marginTop: '0.2rem' }}>
                          Pack: {item.size}
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            marginTop: '0.6rem',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            <button
                              type="button"
                              onClick={() => updateQty(item.productId, item.size, -1)}
                              style={{
                                width: '26px',
                                height: '26px',
                                borderRadius: '8px',
                                border: '1px solid var(--border-warm)',
                                background: 'var(--bg-ivory)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Minus size={13} />
                            </button>
                            <span style={{ fontWeight: 700, fontSize: '0.86rem', minWidth: '18px', textAlign: 'center' }}>
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQty(item.productId, item.size, 1)}
                              style={{
                                width: '26px',
                                height: '26px',
                                borderRadius: '8px',
                                border: '1px solid var(--border-warm)',
                                background: 'var(--bg-ivory)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Plus size={13} />
                            </button>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                            <span style={{ fontWeight: 700, color: 'var(--forest-800)' }}>
                              ₹{item.price * item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeItem(item.productId, item.size)}
                              aria-label="Remove item"
                              style={{
                                background: 'transparent',
                                border: 'none',
                                color: '#9c4a2b',
                                padding: '0.2rem',
                              }}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer Summary */}
            {items.length > 0 && (
              <div
                style={{
                  padding: '1.2rem 1.4rem',
                  borderTop: '1px solid var(--border-warm)',
                  background: 'var(--bg-card)',
                }}
              >
                {totalSavings > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.82rem',
                      color: '#1e5439',
                      fontWeight: 600,
                      marginBottom: '0.45rem',
                    }}
                  >
                    <span>Batch Savings</span>
                    <span>-₹{totalSavings}</span>
                  </div>
                )}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '1.08rem',
                    fontWeight: 700,
                    color: 'var(--forest-800)',
                    marginBottom: '1rem',
                  }}
                >
                  <span>Subtotal</span>
                  <span>₹{subtotal}</span>
                </div>
                <button
                  type="button"
                  onClick={handleCheckout}
                  className="btn-primary"
                  style={{ width: '100%' }}
                >
                  Proceed to Checkout • ₹{subtotal}
                </button>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
