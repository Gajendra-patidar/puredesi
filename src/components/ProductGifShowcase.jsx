export default function ProductGifShowcase() {
  return (
    <div
      style={{
        position: 'relative',
        borderRadius: '28px',
        background: 'linear-gradient(155deg, #fffdf8 0%, #f5ebd6 100%)',
        border: '1px solid rgba(200,138,30,0.28)',
        boxShadow: '0 24px 54px -18px rgba(20,61,41,0.16)',
        padding: '1.35rem',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '0.8rem',
        }}
      >
        <span
          style={{
            fontSize: '0.72rem',
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: '#143d29',
            background: 'rgba(20, 61, 41, 0.08)',
            padding: '0.3rem 0.75rem',
            borderRadius: '999px',
          }}
        >
          Pure देसी • Real Dairy Harvest
        </span>
        <span
          style={{
            fontSize: '0.74rem',
            fontWeight: 700,
            color: '#b07314',
          }}
        >
          100% Bilona Craft
        </span>
      </div>

      <div
        style={{
          borderRadius: '20px',
          overflow: 'hidden',
          border: '1px solid var(--border-warm)',
          background: '#f3ead8',
        }}
      >
        <img
          src="/images/pure-desi-product.gif"
          alt="Pure Desi A2 Gir Cow Ghee, Buffalo Ghee, Haldi Ghee and Desi Makhan Showcase"
          style={{
            width: '100%',
            aspectRatio: '1 / 1',
            objectFit: 'cover',
            display: 'block',
          }}
        />
      </div>
    </div>
  );
}
