import React from 'react';
import { Printer, X } from 'lucide-react';
import { useSiteSettings } from '../context/SiteSettingsContext';

const CODE39_MAP = {
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', A: 'wnnnnwnnw', B: 'nnwnnwnnw',
  C: 'wnwnnwnnn', D: 'nnnnwwnnw', E: 'wnnnwwnnn', F: 'nnwnwwnnn',
  G: 'nnnnnwwnw', H: 'wnnnnwwnn', I: 'nnwnnwwnn', J: 'nnnnwwwnn',
  K: 'wnnnnnnww', L: 'nnwnnnnww', M: 'wnwnnnnwn', N: 'nnnnwnnww',
  O: 'wnnnwnnwn', P: 'nnwnwnnwn', Q: 'nnnnnnwww', R: 'wnnnnnwwn',
  S: 'nnwnnnwwn', T: 'nnnnwnwwn', U: 'wwnnnnnnw', V: 'nwwnnnnnw',
  W: 'wwwnnnnnn', X: 'nwnnwnnnw', Y: 'wwnnwnnnn', Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '*': 'nwnnwnwnn',
  '$': 'nwnwnwnnn', '/': 'nwnwnnnwn', '+': 'nwnnnwnwn', '%': 'nnnwnwnwn',
};

function Code39BarcodeSvg({ value }) {
  const clean = `*${String(value || 'PUREDESI')
    .toUpperCase()
    .replace(/[^0-9A-Z\-. $/+%]/g, '')}*`;

  const bars = [];
  let x = 0;
  const narrow = 2;
  const wide = 5;

  for (let c = 0; c < clean.length; c += 1) {
    const pattern = CODE39_MAP[clean[c]] || CODE39_MAP['-'];
    for (let i = 0; i < pattern.length; i += 1) {
      const w = pattern[i] === 'w' ? wide : narrow;
      if (i % 2 === 0) {
        bars.push(<rect key={`${c}-${i}`} x={x} y={0} width={w} height={46} fill="#000" />);
      }
      x += w;
    }
    x += narrow; // inter-character gap
  }

  return (
    <svg
      viewBox={`0 0 ${Math.max(x, 100)} 46`}
      style={{ width: '100%', maxWidth: '280px', height: '46px', display: 'block', margin: '0 auto' }}
      aria-label={`Barcode ${value}`}
    >
      {bars}
    </svg>
  );
}

function QrMatrixSvg({ value }) {
  const size = 21;
  const seedStr = String(value || 'PURE-DESI');
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isFinder = (r, c) => {
    const inTopLeft = r < 7 && c < 7;
    const inTopRight = r < 7 && c >= size - 7;
    const inBottomLeft = r >= size - 7 && c < 7;
    if (!inTopLeft && !inTopRight && !inBottomLeft) return null;

    const lr = r >= size - 7 ? r - (size - 7) : r;
    const lc = c >= size - 7 ? c - (size - 7) : c;
    if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
    if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
    return false;
  };

  const cells = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const finder = isFinder(r, c);
      let dark = false;
      if (finder !== null) {
        dark = finder;
      } else if ((r === 7 && (c < 8 || c >= size - 8)) || (c === 7 && (r < 8 || r >= size - 8))) {
        dark = false;
      } else if (r === 6 || c === 6) {
        dark = (r + c) % 2 === 0;
      } else {
        const bitMix = Math.imul(hash ^ (r * 31 + c * 17), 2654435761) >>> 0;
        dark = (bitMix & 1) === 1;
      }
      if (dark) {
        cells.push(<rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#000" />);
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      style={{ width: '96px', height: '96px', display: 'block' }}
      aria-label={`QR ${value}`}
    >
      <rect x={0} y={0} width={size} height={size} fill="#fff" />
      {cells}
    </svg>
  );
}

function formatDotDate(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

function buildSku(item) {
  const name = String(item?.productName || 'GHEE')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .toLowerCase()
    .slice(0, 14);
  const size = String(item?.sizeLabel || 'JAR')
    .replace(/[^a-zA-Z0-9]+/g, '')
    .toLowerCase();
  return `${name}_${size}`;
}

export default function OrderInvoiceModal({ order, onClose }) {
  const { settings } = useSiteSettings();
  if (!order) return null;

  const addr = order.shippingAddress || {};
  const sr = order.shiprocketInfo || {};
  const items = Array.isArray(order.items) ? order.items : [];

  const brandName = settings?.brandName || 'Pure Desi';
  const sellerTitle = settings?.contact?.gaushalaName || brandName;
  const sellerAddress = settings?.contact?.address || '104 MG Road, Indore, Madhya Pradesh, 452001';
  const sellerPhone = settings?.contact?.phone || '';
  const pickupPinMatch = sellerAddress.match(/\b(\d{6})\b/);
  const pickupPincode = pickupPinMatch ? pickupPinMatch[1] : '452001';

  const awbOrOrder = sr.awbCode || order.orderNumber;
  const courierName = sr.courierName || 'Shiprocket Express';
  const shippingFee = Number(order.shippingFee || 0);
  const subtotal = Number(
    order.subtotal > 0
      ? order.subtotal
      : items.reduce((s, it) => s + Number(it.price || 0) * Number(it.quantity || 1), 0)
  );
  const totalAmount = Number(order.totalAmount || subtotal + shippingFee);

  const stateLower = String(addr.state || '').trim().toLowerCase();
  const isIntraState = stateLower === 'madhya pradesh' || stateLower === 'mp';

  const itemRows = items.map((it) => {
    const qty = Number(it.quantity || 1);
    const gross = Number(it.price || 0) * qty;
    const taxable = gross / 1.05;
    const gst = gross - taxable;
    return {
      description: `${it.productName}${it.sizeLabel ? ` - ${it.sizeLabel}` : ''}`,
      sku: buildSku(it),
      sizeLabel: it.sizeLabel || 'Standard',
      hsn: '0405',
      qty,
      gross,
      discount: 0,
      taxable,
      gst,
      total: gross,
    };
  });

  const shipTaxable = shippingFee / 1.05;
  const shipGst = shippingFee - shipTaxable;
  const totalGst = itemRows.reduce((s, r) => s + r.gst, 0) + shipGst;

  const handlePrint = () => {
    const sheet = document.getElementById('printable-label-invoice-sheet');
    if (!sheet) {
      window.print();
      return;
    }
    const win = window.open('', '_blank', 'width=900,height=1100');
    if (!win) {
      window.print();
      return;
    }
    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Label & Tax Invoice - ${order.orderNumber}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 18px; font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; }
    @page { size: A4 portrait; margin: 10mm; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>${sheet.outerHTML}</body>
</html>`);
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
    }, 200);
  };

  const renderTaxCell = (gstAmt) => {
    if (isIntraState) {
      const half = (gstAmt / 2).toFixed(2);
      return (
        <>
          <div>CGST @2.5% Rs.{half}</div>
          <div>SGST @2.5% Rs.{half}</div>
        </>
      );
    }
    return (
      <>
        <div>IGST @5.0%</div>
        <div>Rs.{gstAmt.toFixed(2)}</div>
      </>
    );
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(15, 23, 42, 0.72)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        overflowY: 'auto',
        padding: '20px 14px',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '820px',
          background: '#fff',
          borderRadius: '10px',
          overflow: 'hidden',
          boxShadow: '0 25px 60px rgba(0,0,0,0.35)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Action Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 18px',
            background: '#1E293B',
            color: '#fff',
          }}
        >
          <div>
            <strong style={{ fontSize: '0.95rem' }}>Shipping Label &amp; Tax Invoice</strong>
            <span style={{ marginLeft: '10px', fontSize: '0.8rem', color: '#CBD5E1' }}>
              Order #{order.orderNumber}
            </span>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={handlePrint}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '6px',
                border: 'none',
                background: '#B87A14',
                color: '#fff',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              <Printer size={15} /> Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice preview"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '32px',
                height: '32px',
                borderRadius: '6px',
                border: '1px solid rgba(255,255,255,0.2)',
                background: 'transparent',
                color: '#fff',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Printable Sheet matching reference image layout */}
        <div style={{ padding: '20px', overflowX: 'auto', background: '#fff' }}>
          <div
            id="printable-label-invoice-sheet"
            style={{
              width: '100%',
              minWidth: '680px',
              margin: '0 auto',
              fontFamily: 'Arial, Helvetica, sans-serif',
              color: '#000',
              fontSize: '12px',
              lineHeight: 1.4,
            }}
          >
            {/* ================= TOP BOX: SHIPPING LABEL ================= */}
            <div style={{ border: '2px solid #000' }}>
              <div style={{ display: 'flex', borderBottom: '2px solid #000' }}>
                {/* Left Column: Customer Address + Return Address */}
                <div style={{ width: '43%', borderRight: '2px solid #000', display: 'flex', flexDirection: 'column' }}>
                  <div style={{ padding: '10px 12px', borderBottom: '2px solid #000', minHeight: '115px' }}>
                    <div style={{ fontWeight: 700, fontSize: '12px', marginBottom: '2px' }}>Customer Address</div>
                    <div style={{ fontWeight: 700, fontSize: '14px', marginBottom: '2px' }}>
                      {addr.fullName || 'Customer'}
                    </div>
                    <div>{addr.addressLine}</div>
                    <div>
                      {[addr.city, addr.state, addr.pincode].filter(Boolean).join(', ')}
                    </div>
                    {addr.phone && <div style={{ marginTop: '3px', fontWeight: 600 }}>Ph: {addr.phone}</div>}
                  </div>

                  <div style={{ padding: '10px 12px', flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: '12px', marginBottom: '3px' }}>
                      If undelivered, return to:
                    </div>
                    <div style={{ fontWeight: 600 }}>{sellerTitle}</div>
                    <div>{sellerAddress}</div>
                    {sellerPhone && <div>Ph: {sellerPhone}</div>}
                  </div>
                </div>

                {/* Right Column: Payment Bar + Courier + QR + Barcode */}
                <div style={{ width: '57%', display: 'flex', flexDirection: 'column' }}>
                  <div
                    style={{
                      background: '#000',
                      color: '#fff',
                      padding: '8px 12px',
                      fontSize: '15px',
                      fontWeight: 600,
                      letterSpacing: '0.2px',
                    }}
                  >
                    PREPAID: Paid Online (Rs.{totalAmount.toFixed(2)})
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      padding: '12px 14px 8px',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '18px', fontWeight: 700, marginBottom: '6px' }}>{courierName}</div>
                      <span
                        style={{
                          display: 'inline-block',
                          background: '#000',
                          color: '#fff',
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '2px',
                          marginBottom: '8px',
                        }}
                      >
                        Pickup
                      </span>
                      <div style={{ fontSize: '11px', marginTop: '4px' }}>Destination Code</div>
                      <div style={{ fontSize: '12px', fontWeight: 700, marginBottom: '8px' }}>
                        {addr.pincode || '—'}
                      </div>
                      <div style={{ fontSize: '11px' }}>Return Code</div>
                      <div style={{ fontSize: '12px', fontWeight: 700 }}>{pickupPincode}</div>
                    </div>

                    <div style={{ paddingLeft: '10px' }}>
                      <QrMatrixSvg value={`${awbOrOrder}|${addr.pincode || ''}|${brandName}`} />
                    </div>
                  </div>

                  <div style={{ padding: '4px 14px 12px', textAlign: 'center', marginTop: 'auto' }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, marginBottom: '4px', letterSpacing: '0.6px' }}>
                      {awbOrOrder}
                    </div>
                    <Code39BarcodeSvg value={awbOrOrder} />
                  </div>
                </div>
              </div>

              {/* Product Details Table */}
              <div style={{ padding: '8px 12px 10px' }}>
                <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>Product Details</div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                  <thead>
                    <tr style={{ textAlign: 'left', fontWeight: 700 }}>
                      <th style={{ padding: '2px 6px 4px 0' }}>SKU</th>
                      <th style={{ padding: '2px 6px 4px' }}>Size</th>
                      <th style={{ padding: '2px 6px 4px' }}>Qty</th>
                      <th style={{ padding: '2px 6px 4px' }}>Product</th>
                      <th style={{ padding: '2px 0 4px 6px', textAlign: 'right' }}>Order No.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {itemRows.map((row, idx) => (
                      <tr key={idx}>
                        <td style={{ padding: '2px 6px 2px 0' }}>{row.sku}</td>
                        <td style={{ padding: '2px 6px' }}>{row.sizeLabel}</td>
                        <td style={{ padding: '2px 6px' }}>{row.qty}</td>
                        <td style={{ padding: '2px 6px' }}>{row.description}</td>
                        <td style={{ padding: '2px 0 2px 6px', textAlign: 'right' }}>
                          {order.orderNumber}_{idx + 1}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ================= FOLD HERE DIVIDER ================= */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                margin: '10px 0',
                fontSize: '11px',
                color: '#333',
              }}
            >
              <div style={{ flex: 1, borderTop: '1px dashed #666' }} />
              <span style={{ padding: '0 10px', fontWeight: 600 }}>Fold Here</span>
              <div style={{ flex: 1, borderTop: '1px dashed #666' }} />
            </div>

            {/* ================= BOTTOM BOX: TAX INVOICE ================= */}
            <div style={{ border: '2px solid #000' }}>
              {/* Invoice Header */}
              <div
                style={{
                  position: 'relative',
                  borderBottom: '2px solid #000',
                  padding: '6px 10px',
                  textAlign: 'center',
                  fontWeight: 700,
                  fontSize: '13px',
                }}
              >
                <span>TAX INVOICE</span>
                <span
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    fontSize: '11px',
                    fontWeight: 700,
                  }}
                >
                  Original For Recipient
                </span>
              </div>

              {/* 3-Column Address / Seller Info */}
              <div style={{ display: 'flex', borderBottom: '2px solid #000' }}>
                <div style={{ width: '28%', padding: '8px 10px', borderRight: '2px solid #000' }}>
                  <div style={{ fontWeight: 700, marginBottom: '2px' }}>BILL TO</div>
                  <div>{addr.fullName || 'Customer'}</div>
                  <div>{[addr.city, addr.state, addr.pincode].filter(Boolean).join(', ')}</div>
                  <div style={{ marginTop: '4px' }}>Place of Supply: {addr.state || 'India'}</div>
                </div>

                <div style={{ width: '36%', padding: '8px 10px', borderRight: '2px solid #000' }}>
                  <div style={{ fontWeight: 700, marginBottom: '2px' }}>SHIP TO</div>
                  <div>{addr.fullName || 'Customer'}</div>
                  <div>
                    {[addr.addressLine, addr.city, addr.state, addr.pincode].filter(Boolean).join(', ')}
                  </div>
                </div>

                <div style={{ width: '36%', padding: '8px 10px', fontSize: '11px' }}>
                  <div style={{ fontWeight: 700, marginBottom: '2px' }}>
                    Sold by : {sellerTitle}, {sellerAddress}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginTop: '6px' }}>
                    <div>
                      <div>Purchase Order No.</div>
                      <div style={{ fontWeight: 700 }}>{order.orderNumber}</div>
                    </div>
                    <div>
                      <div>Invoice No.</div>
                      <div style={{ fontWeight: 700 }}>INV-{order.orderNumber}</div>
                    </div>
                    <div>
                      <div>Order Date</div>
                      <div style={{ fontWeight: 700 }}>{formatDotDate(order.createdAt)}</div>
                    </div>
                    <div>
                      <div>Invoice Date</div>
                      <div style={{ fontWeight: 700 }}>{formatDotDate(order.createdAt)}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Invoice Items Table */}
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px' }}>
                <thead>
                  <tr style={{ borderBottom: '1.5px solid #000', textAlign: 'left' }}>
                    <th style={{ padding: '7px 8px' }}>Description</th>
                    <th style={{ padding: '7px 6px' }}>HSN</th>
                    <th style={{ padding: '7px 6px' }}>Qty</th>
                    <th style={{ padding: '7px 6px' }}>Gross Amount</th>
                    <th style={{ padding: '7px 6px' }}>Discount</th>
                    <th style={{ padding: '7px 6px' }}>Taxable Value</th>
                    <th style={{ padding: '7px 6px' }}>Taxes</th>
                    <th style={{ padding: '7px 8px', textAlign: 'right' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {itemRows.map((row, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #DDD' }}>
                      <td style={{ padding: '8px' }}>{row.description}</td>
                      <td style={{ padding: '8px 6px' }}>{row.hsn}</td>
                      <td style={{ padding: '8px 6px' }}>{row.qty}</td>
                      <td style={{ padding: '8px 6px' }}>Rs.{row.gross.toFixed(2)}</td>
                      <td style={{ padding: '8px 6px' }}>Rs.{row.discount.toFixed(2)}</td>
                      <td style={{ padding: '8px 6px' }}>Rs.{row.taxable.toFixed(2)}</td>
                      <td style={{ padding: '8px 6px' }}>{renderTaxCell(row.gst)}</td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>Rs.{row.total.toFixed(2)}</td>
                    </tr>
                  ))}

                  {shippingFee > 0 && (
                    <tr style={{ borderBottom: '1px solid #DDD' }}>
                      <td style={{ padding: '8px' }}>Other Charges</td>
                      <td style={{ padding: '8px 6px' }}>9965</td>
                      <td style={{ padding: '8px 6px' }}>NA</td>
                      <td style={{ padding: '8px 6px' }}>Rs.{shippingFee.toFixed(2)}</td>
                      <td style={{ padding: '8px 6px' }}>Rs.0.00</td>
                      <td style={{ padding: '8px 6px' }}>Rs.{shipTaxable.toFixed(2)}</td>
                      <td style={{ padding: '8px 6px' }}>{renderTaxCell(shipGst)}</td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>Rs.{shippingFee.toFixed(2)}</td>
                    </tr>
                  )}

                  <tr style={{ borderTop: '1px solid #CCC', borderBottom: '2px solid #000', fontWeight: 700 }}>
                    <td style={{ padding: '8px' }} colSpan={6}>
                      Total
                    </td>
                    <td style={{ padding: '8px 6px' }}>Rs.{totalGst.toFixed(2)}</td>
                    <td style={{ padding: '8px', textAlign: 'right' }}>Rs.{totalAmount.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>

              {/* Legal Footer */}
              <div style={{ padding: '7px 10px', fontSize: '10.5px', lineHeight: 1.4 }}>
                Tax is not payable on reverse charge basis. This is a computer generated invoice and does not require
                signature. Other charges are charges that are applicable to your order and include charges for logistics
                fee (where applicable).
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
