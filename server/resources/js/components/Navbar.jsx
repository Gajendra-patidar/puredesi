import { useState, useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ShoppingBag, Menu, X, ShieldCheck } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useSiteSettings } from '../context/SiteSettingsContext';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/shop', label: 'Shop Ghee' },
  { to: '/our-story', label: 'Bilona Story' },
  { to: '/recipes', label: 'Recipes' },
  { to: '/blog', label: 'Blog' },
  { to: '/reviews', label: 'Reviews' },
  { to: '/track-order', label: 'My Orders' },
  { to: '/my-rewards', label: 'My Rewards' },
  { to: '/contact', label: 'Contact' },
];

export default function Navbar() {
  const { totalCount, setIsOpen } = useCart();
  const { settings } = useSiteSettings();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      {/* Top Heritage Announcement Strip */}
      <div
        style={{
          background: 'var(--forest-800)',
          color: '#fbf7ee',
          fontSize: '0.78rem',
          fontWeight: 500,
          padding: '0.45rem 1rem',
          textAlign: 'center',
          letterSpacing: '0.03em',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.5rem',
        }}
      >
        <ShieldCheck size={14} color="#e5a93b" />
        <span>
          {settings.announcementText}
        </span>
      </div>

      {/* Main Sticky Header */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          background: scrolled ? 'rgba(251, 247, 238, 0.92)' : 'rgba(251, 247, 238, 0.98)',
          backdropFilter: 'blur(14px)',
          borderBottom: scrolled ? '1px solid var(--border-warm)' : '1px solid rgba(228,216,193,0.45)',
          boxShadow: scrolled ? '0 8px 26px -14px rgba(92, 17, 30, 0.14)' : 'none',
          transition: 'all 0.25s ease',
        }}
      >
        <div
          className="container"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            height: '76px',
            gap: '1rem',
          }}
        >
          {/* Exact User-Provided Brand Logo */}
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              flexShrink: 0,
            }}
            aria-label="Pure Desi Home"
          >
            <img
              src={settings.media?.logo || '/logo.png'}
              alt="Pure देसी Logo"
              style={{
                height: '66px',
                width: 'auto',
                objectFit: 'contain',
              }}
            />
          </Link>

          {/* Desktop Navigation */}
          <nav
            className="desktop-nav"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '1.75rem',
            }}
          >
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                style={({ isActive }) => ({
                  fontSize: '0.92rem',
                  fontWeight: isActive ? 700 : 500,
                  color: isActive ? 'var(--forest-800)' : 'var(--ink-700)',
                  position: 'relative',
                  padding: '0.35rem 0',
                  transition: 'color 0.2s ease',
                })}
              >
                {({ isActive }) => (
                  <>
                    {link.label}
                    {isActive && (
                      <motion.span
                        layoutId="nav-underline"
                        style={{
                          position: 'absolute',
                          left: 0,
                          right: 0,
                          bottom: -2,
                          height: '2.5px',
                          borderRadius: '99px',
                          background: 'linear-gradient(90deg, var(--gold-500), var(--forest-800))',
                        }}
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Right Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => setIsOpen(true)}
              style={{
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.55rem 1.05rem',
                borderRadius: '999px',
                border: '1.5px solid var(--forest-800)',
                background: 'var(--bg-card)',
                color: 'var(--forest-800)',
                fontWeight: 600,
                fontSize: '0.88rem',
              }}
            >
              <ShoppingBag size={17} />
              <span>Cart</span>
              <span
                style={{
                  minWidth: '20px',
                  height: '20px',
                  borderRadius: '999px',
                  background: 'var(--gold-500)',
                  color: '#fff',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0 5px',
                }}
              >
                {totalCount}
              </span>
            </motion.button>

            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle Menu"
              style={{
                display: 'none',
                background: 'transparent',
                border: '1px solid var(--border-warm)',
                borderRadius: '10px',
                padding: '0.45rem',
                color: 'var(--forest-800)',
              }}
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              style={{
                overflow: 'hidden',
                borderTop: '1px solid var(--border-warm)',
                background: 'var(--bg-ivory)',
              }}
            >
              <div
                className="container"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.4rem',
                  padding: '1rem 0 1.35rem',
                }}
              >
                {NAV_LINKS.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    style={({ isActive }) => ({
                      padding: '0.65rem 0.9rem',
                      borderRadius: '12px',
                      fontWeight: isActive ? 700 : 500,
                      background: isActive ? 'var(--bg-parchment)' : 'transparent',
                      color: isActive ? 'var(--forest-800)' : 'var(--ink-700)',
                    })}
                  >
                    {link.label}
                  </NavLink>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <style>{`
        @media (max-width: 900px) {
          .desktop-nav {
            display: none !important;
          }
          .mobile-menu-btn {
            display: inline-flex !important;
          }
        }
      `}</style>
    </>
  );
}
