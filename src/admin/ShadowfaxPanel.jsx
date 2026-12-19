import { useState, useEffect, useCallback } from 'react';
import {
  Truck,
  CheckCircle2,
  RefreshCw,
  Calculator,
  MapPin,
  FileText,
  XCircle,
  History,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api/client';
import { cardBox, inputStyle } from './adminStyles';

export function ShadowfaxConsole({ notify }) {
  const [status, setStatus] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(false);

  const [originPin, setOriginPin] = useState('452001');
  const [destPin, setDestPin] = useState('');
  const [weight, setWeight] = useState('0.5');
  const [serviceRes, setServiceRes] = useState(null);
  const [rateRes, setRateRes] = useState(null);
  const [checking, setChecking] = useState(false);

  const loadConsole = useCallback(async () => {
    setLoading(true);
    try {
      const [st, dash] = await Promise.all([
        api.getShadowfaxStatus(),
        api.getShadowfaxDashboard(),
      ]);
      setStatus(st);
      setDashboard(dash);
      if (st?.pickupPincode) {
        setOriginPin(String(st.pickupPincode));
      }
    } catch {
      setStatus(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConsole();
  }, [loadConsole]);

  const handleCheck = async (e) => {
    e.preventDefault();
    if (!destPin.trim()) return;
    setChecking(true);
    setServiceRes(null);
    setRateRes(null);
    try {
      const [svc, rate] = await Promise.all([
        api.checkAdminShadowfaxServiceability(destPin.trim(), originPin.trim()),
        api.calculateShadowfaxRate({
          originPincode: originPin.trim(),
          destinationPincode: destPin.trim(),
          weight: Number(weight) || 0.5,
        }).catch((err) => ({ available: false, message: err.message })),
      ]);
      setServiceRes(svc);
      setRateRes(rate);
    } catch (err) {
      notify(err.message, true);
    } finally {
      setChecking(false);
    }
  };

  const statItems = dashboard
    ? [
        { label: 'Total', val: dashboard.totalShipments },
        { label: 'Pending Pickup', val: dashboard.pendingPickup },
        { label: 'Picked Up', val: dashboard.pickedUp },
        { label: 'In Transit', val: dashboard.inTransit },
        { label: 'Out for Delivery', val: dashboard.outForDelivery },
        { label: 'Delivered', val: dashboard.delivered },
        { label: 'Failed', val: dashboard.failedDelivery },
        { label: 'RTO', val: dashboard.rto },
        { label: 'Cancelled', val: dashboard.cancelled },
      ]
    : [];

  return (
    <div style={{ ...cardBox, display: 'grid', gap: '0.85rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <Truck size={19} color="#5c111e" />
          <strong style={{ color: 'var(--forest-800)', fontSize: '1.02rem' }}>
            Shadowfax Logistics Console
          </strong>
          {status && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                padding: '0.2rem 0.65rem',
                borderRadius: '999px',
                fontSize: '0.74rem',
                fontWeight: 700,
                background: status.configured ? '#e7f4ec' : '#fff3cd',
                color: status.configured ? '#5c111e' : '#856404',
              }}
            >
              <CheckCircle2 size={12} />
              {status.configured
                ? `Configured (${String(status.env || 'staging').toUpperCase()})`
                : 'Add SHADOWFAX_API_TOKEN in .env'}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={loadConsole}
          disabled={loading}
          className="btn-outline"
          style={{ padding: '0.4rem 0.85rem', fontSize: '0.78rem' }}
        >
          <RefreshCw size={13} /> {loading ? 'Refreshing...' : 'Refresh Shadowfax'}
        </button>
      </div>

      {statItems.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
            gap: '0.5rem',
          }}
        >
          {statItems.map((item) => (
            <div
              key={item.label}
              style={{
                padding: '0.5rem 0.7rem',
                borderRadius: '10px',
                background: 'var(--bg-ivory)',
                border: '1px solid var(--border-warm)',
              }}
            >
              <div style={{ fontSize: '0.7rem', color: 'var(--ink-500)', fontWeight: 600 }}>
                {item.label}
              </div>
              <div style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--forest-800)' }}>
                {item.val}
              </div>
            </div>
          ))}
        </div>
      )}

      <form
        onSubmit={handleCheck}
        style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}
      >
        <input
          type="text"
          value={originPin}
          onChange={(e) => setOriginPin(e.target.value)}
          placeholder="Pickup Pincode"
          style={{ ...inputStyle, width: '130px', padding: '0.45rem 0.75rem', fontSize: '0.82rem' }}
        />
        <input
          type="text"
          value={destPin}
          onChange={(e) => setDestPin(e.target.value)}
          placeholder="Delivery Pincode (e.g. 560034)"
          style={{ ...inputStyle, flex: '1 1 190px', padding: '0.45rem 0.75rem', fontSize: '0.82rem' }}
        />
        <input
          type="number"
          step="0.1"
          min="0.1"
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
          placeholder="Weight (kg)"
          style={{ ...inputStyle, width: '105px', padding: '0.45rem 0.75rem', fontSize: '0.82rem' }}
        />
        <button
          type="submit"
          disabled={checking}
          className="btn-primary"
          style={{ padding: '0.48rem 0.95rem', fontSize: '0.8rem' }}
        >
          <Calculator size={13} /> {checking ? 'Checking...' : 'Check Serviceability & Rate'}
        </button>
      </form>

      {(serviceRes || rateRes) && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', fontSize: '0.8rem' }}>
          {serviceRes && (
            <span
              style={{
                padding: '0.3rem 0.7rem',
                borderRadius: '10px',
                background: serviceRes.serviceable ? '#e7f4ec' : '#fdecec',
                color: serviceRes.serviceable ? '#5c111e' : '#9c2b2b',
                fontWeight: 600,
              }}
            >
              {serviceRes.message}{' '}
              {serviceRes.services?.length > 0 && `(${serviceRes.services.join(', ')})`}
            </span>
          )}
          {rateRes && (
            <span
              style={{
                padding: '0.3rem 0.7rem',
                borderRadius: '10px',
                background: 'var(--bg-parchment)',
                border: '1px solid var(--border-warm)',
                color: 'var(--forest-800)',
              }}
            >
              {rateRes.available
                ? `Courier Charge: â‚¹${rateRes.totalCourierCharge} (Rate â‚¹${rateRes.shippingRate} + GST â‚¹${rateRes.gst}, Zone ${rateRes.zone})`
                : `Rate Quote: ${rateRes.message}`}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function OrderShadowfaxSection({ order, onRefresh, notify }) {
  const [busy, setBusy] = useState(false);
  const [details, setDetails] = useState(null);
  const [pod, setPod] = useState(null);

  const sfx = order.shadowfaxShipment;

  const handleCreate = async () => {
    if (!window.confirm(`Create Shadowfax shipment for #${order.orderNumber}?`)) return;
    setBusy(true);
    try {
      await api.createShadowfaxShipment(order._id);
      notify(`Shadowfax shipment created for #${order.orderNumber}`);
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusy(false);
    }
  };

  const handleTrack = async () => {
    setBusy(true);
    try {
      const res = await api.trackShadowfaxShipment(order._id);
      setDetails(res);
      notify(`Tracking refreshed for ${sfx?.awbNumber}`);
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusy(false);
    }
  };

  const handleHistory = async () => {
    setBusy(true);
    try {
      const res = await api.getShadowfaxHistory(order._id);
      const latest = res.shipments?.[0];
      setDetails({ histories: latest?.histories || [] });
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusy(false);
    }
  };

  const handleLabel = async () => {
    setBusy(true);
    try {
      const res = await api.getShadowfaxLabel(order._id, 'pdf');
      if (res.labelUrl) {
        window.open(res.labelUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusy(false);
    }
  };

  const handlePod = async () => {
    setBusy(true);
    try {
      const res = await api.getShadowfaxPod(order._id);
      setPod(res);
      if (!res.available) {
        notify(res.message || 'POD not available yet');
      }
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    const reason = window.prompt(`Enter cancellation reason for #${order.orderNumber}:`, 'Cancelled by admin');
    if (reason === null) return;
    setBusy(true);
    try {
      await api.cancelShadowfaxShipment(order._id, reason);
      notify(`Shadowfax shipment cancelled for #${order.orderNumber}`);
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusy(false);
    }
  };

  const isCancellable = sfx && !['delivered', 'rto_d', 'rts_d', 'cancelled', 'cancelled_by_customer'].includes(sfx.shipmentStatus);

  return (
    <div
      style={{
        marginTop: '0.65rem',
        padding: '0.75rem 0.9rem',
        borderRadius: '12px',
        background: 'var(--bg-ivory)',
        border: '1px solid var(--border-warm)',
        display: 'grid',
        gap: '0.55rem',
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem' }}>
        <div style={{ fontSize: '0.82rem' }}>
          <strong>Shadowfax:</strong>{' '}
          {sfx ? (
            <span style={{ color: '#5c111e', fontWeight: 600 }}>
              AWB <code>{sfx.awbNumber || sfx.clientOrderId}</code> â€¢ {sfx.shipmentStatus} â€¢{' '}
              {String(sfx.paymentMode || '').toUpperCase()}
              {sfx.paymentMode === 'cod' ? ` (COD â‚¹${sfx.codAmount})` : ''}
              {sfx.shippingCharge != null ? ` â€¢ Charge â‚¹${sfx.shippingCharge}` : ''}
            </span>
          ) : (
            <span style={{ color: 'var(--ink-500)' }}>Not booked with Shadowfax</span>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          {(!sfx || sfx.shipmentStatus === 'cancelled' || sfx.shipmentStatus === 'cancelled_by_customer') &&
            order.orderStatus !== 'cancelled' && (
              <button
                type="button"
                disabled={busy}
                onClick={handleCreate}
                className="btn-primary"
                style={{ padding: '0.38rem 0.78rem', fontSize: '0.75rem' }}
              >
                <Truck size={13} /> {busy ? 'Booking...' : 'Create Shadowfax Shipment'}
              </button>
            )}

          {sfx && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleTrack}
                className="btn-outline"
                style={{ padding: '0.36rem 0.72rem', fontSize: '0.74rem' }}
              >
                <MapPin size={13} /> Track
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleLabel}
                className="btn-outline"
                style={{ padding: '0.36rem 0.72rem', fontSize: '0.74rem' }}
              >
                <FileText size={13} /> Label
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleHistory}
                className="btn-outline"
                style={{ padding: '0.36rem 0.72rem', fontSize: '0.74rem' }}
              >
                <History size={13} /> History
              </button>
              {['delivered', 'rto_d', 'rts_d'].includes(sfx.shipmentStatus) && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handlePod}
                  className="btn-outline"
                  style={{ padding: '0.36rem 0.72rem', fontSize: '0.74rem' }}
                >
                  <ShieldCheck size={13} /> POD
                </button>
              )}
              {isCancellable && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCancel}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.28rem',
                    padding: '0.36rem 0.72rem',
                    borderRadius: '999px',
                    border: '1px solid #f0c2c2',
                    background: '#fff5f5',
                    color: '#9c2b2b',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                  }}
                >
                  <XCircle size={13} /> Cancel SFX
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {sfx?.lastTrackingUpdate && (
        <div style={{ fontSize: '0.76rem', color: 'var(--ink-700)' }}>
          <strong>Last Update:</strong> {sfx.lastTrackingUpdate.statusLabel}
          {sfx.lastTrackingUpdate.location ? ` @ ${sfx.lastTrackingUpdate.location}` : ''}
          {sfx.lastTrackingUpdate.eventTimestamp
            ? ` (${new Date(sfx.lastTrackingUpdate.eventTimestamp).toLocaleString('en-IN')})`
            : ''}
        </div>
      )}

      {details?.histories?.length > 0 && (
        <div style={{ fontSize: '0.76rem', color: 'var(--ink-700)', borderTop: '1px dashed var(--border-warm)', paddingTop: '0.45rem' }}>
          <strong>Tracking Timeline:</strong>
          <div style={{ display: 'grid', gap: '0.25rem', marginTop: '0.25rem' }}>
            {details.histories.map((h, i) => (
              <div key={`${h.eventCode}-${i}`}>
                â€¢ <strong>{h.statusLabel}</strong> {h.location ? `(${h.location})` : ''} â€”{' '}
                {h.eventTimestamp ? new Date(h.eventTimestamp).toLocaleString('en-IN') : ''}
              </div>
            ))}
          </div>
        </div>
      )}

      {pod?.available && (
        <div style={{ fontSize: '0.76rem', color: '#5c111e', borderTop: '1px dashed var(--border-warm)', paddingTop: '0.45rem' }}>
          <strong>Proof of Delivery:</strong> {pod.recipient} {pod.recipientName ? `â€” ${pod.recipientName}` : ''}{' '}
          {pod.recipientSignatureUrl && (
            <a href={pod.recipientSignatureUrl} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>
              View Signature
            </a>
          )}
        </div>
      )}
    </div>
  );
}
