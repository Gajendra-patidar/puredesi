import { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Search,
  Truck,
  ChevronDown,
  ChevronUp,
  Trash2,
  MapPin,
  Clock,
  History,
  PackageCheck,
  FileText,
  Tag,
  CalendarCheck,
  XCircle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { api } from '../api/client';
import { cardBox, inputStyle, STATUS_COLORS } from './adminStyles';

const INCOMING_STATUSES = new Set(['placed', 'packed', 'shipped', 'in_transit']);
const HISTORY_STATUSES = new Set(['delivered', 'cancelled']);

export default function AdminOrders({ orders, onRefresh, notify }) {
  const [orderView, setOrderView] = useState('incoming');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [expandedId, setExpandedId] = useState(null);
  const [busyId, setBusyId] = useState('');

  // Shiprocket panel state
  const [srStatus, setSrStatus] = useState(null);
  const [srLoading, setSrLoading] = useState(false);
  const [pickupPin, setPickupPin] = useState('452001');
  const [deliveryPin, setDeliveryPin] = useState('');
  const [serviceability, setServiceability] = useState(null);
  const [checkingService, setCheckingService] = useState(false);
  const [creatingTest, setCreatingTest] = useState(false);

  const handleCreateTestOrder = async () => {
    setCreatingTest(true);
    try {
      const ord = await api.createShiprocketTestOrder();
      notify(`Test Order #${ord.orderNumber} created! Click "Push Shiprocket" to test.`);
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setCreatingTest(false);
    }
  };

  const loadShiprocketStatus = useCallback(async () => {
    setSrLoading(true);
    try {
      const data = await api.getShiprocketStatus();
      setSrStatus(data);
      if (data?.pickupLocations?.[0]?.pinCode) {
        setPickupPin(String(data.pickupLocations[0].pinCode));
      }
    } catch {
      setSrStatus(null);
    } finally {
      setSrLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShiprocketStatus();
  }, [loadShiprocketStatus]);

  const handleCheckServiceability = async (e) => {
    e.preventDefault();
    if (!deliveryPin.trim()) return;
    setCheckingService(true);
    try {
      const res = await api.checkShiprocketServiceability(pickupPin.trim(), deliveryPin.trim(), 0.5);
      setServiceability(res);
    } catch (err) {
      notify(err.message, true);
    } finally {
      setCheckingService(false);
    }
  };

  const counts = useMemo(() => {
    let incoming = 0;
    let history = 0;
    let delivered = 0;
    let inTransit = 0;
    for (const o of orders) {
      if (INCOMING_STATUSES.has(o.orderStatus)) incoming++;
      if (HISTORY_STATUSES.has(o.orderStatus)) history++;
      if (o.orderStatus === 'delivered') delivered++;
      if (o.orderStatus === 'shipped' || o.orderStatus === 'in_transit') inTransit++;
    }
    return { incoming, history, all: orders.length, delivered, inTransit };
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderView === 'incoming' && !INCOMING_STATUSES.has(o.orderStatus)) return false;
      if (orderView === 'history' && !HISTORY_STATUSES.has(o.orderStatus)) return false;
      if (statusFilter !== 'all' && o.orderStatus !== statusFilter) return false;
      if (paymentFilter !== 'all' && o.paymentStatus !== paymentFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber?.toLowerCase().includes(q) ||
        o.shippingAddress?.fullName?.toLowerCase().includes(q) ||
        o.shippingAddress?.phone?.toLowerCase().includes(q) ||
        o.shippingAddress?.email?.toLowerCase().includes(q) ||
        o.shiprocketInfo?.awbCode?.toLowerCase().includes(q)
      );
    });
  }, [orders, orderView, search, statusFilter, paymentFilter]);

  const handleStatusUpdate = async (orderId, patch) => {
    setBusyId(orderId);
    try {
      await api.updateOrderStatus(orderId, patch);
      notify('Order updated');
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusyId('');
    }
  };

  const handlePushShiprocket = async (orderId) => {
    setBusyId(orderId);
    try {
      await api.pushOrderToShiprocket(orderId);
      notify('Order pushed to Shiprocket');
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusyId('');
    }
  };

  const handleAssignAwb = async (orderId) => {
    setBusyId(orderId);
    try {
      await api.assignShiprocketAwb(orderId);
      notify('AWB assigned in Shiprocket');
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusyId('');
    }
  };

  const handleRequestPickup = async (orderId) => {
    setBusyId(orderId);
    try {
      await api.requestShiprocketPickup(orderId);
      notify('Shiprocket courier pickup scheduled');
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusyId('');
    }
  };

  const handleOpenDocument = async (orderId, type) => {
    setBusyId(orderId);
    try {
      const res =
        type === 'label'
          ? await api.getShiprocketLabel(orderId)
          : await api.getShiprocketInvoice(orderId);
      if (res?.url) {
        window.open(res.url, '_blank', 'noopener,noreferrer');
      } else {
        notify('Document URL not returned by Shiprocket', true);
      }
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusyId('');
    }
  };

  const handleCancelShiprocket = async (order) => {
    if (!window.confirm(`Cancel Shiprocket shipment for #${order.orderNumber}?`)) return;
    setBusyId(order._id);
    try {
      await api.cancelShiprocketOrder(order._id);
      notify(`Cancelled Shiprocket shipment for #${order.orderNumber}`);
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusyId('');
    }
  };

  const handleDeleteOrder = async (order) => {
    if (!window.confirm(`Delete order #${order.orderNumber}? This cannot be undone.`)) return;
    setBusyId(order._id);
    try {
      await api.deleteOrder(order._id);
      notify(`Deleted order #${order.orderNumber}`);
      await onRefresh();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusyId('');
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.1rem' }}>
      {/* Shiprocket Connection & Serviceability Card */}
      <div style={{ ...cardBox, display: 'grid', gap: '0.85rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <Truck size={19} color="#143d29" />
            <strong style={{ color: 'var(--forest-800)', fontSize: '1.02rem' }}>
              Shiprocket Shipping Console
            </strong>
            {srStatus && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: '0.2rem 0.65rem',
                  borderRadius: '999px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  background: srStatus.connected ? '#e7f4ec' : '#fff3cd',
                  color: srStatus.connected ? '#143d29' : '#856404',
                }}
              >
                <CheckCircle2 size={12} />
                {srStatus.connected
                  ? `Live Connected (${srStatus.email})`
                  : srStatus.mode === 'sandbox'
                  ? 'Sandbox Mode (Add API Keys in .env)'
                  : `Auth Issue: ${srStatus.message}`}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={handleCreateTestOrder}
              disabled={creatingTest}
              className="btn-gold"
              style={{ padding: '0.4rem 0.85rem', fontSize: '0.78rem' }}
            >
              {creatingTest ? 'Creating...' : '+ Create Test Order'}
            </button>
            <button
              type="button"
              onClick={loadShiprocketStatus}
              disabled={srLoading}
              className="btn-outline"
              style={{ padding: '0.4rem 0.85rem', fontSize: '0.78rem' }}
            >
              <RefreshCw size={13} /> {srLoading ? 'Checking...' : 'Test Shiprocket'}
            </button>
          </div>
        </div>

        {srStatus?.pickupLocations?.length > 0 && (
          <div style={{ fontSize: '0.8rem', color: 'var(--ink-700)' }}>
            <strong>Pickup Locations:</strong>{' '}
            {srStatus.pickupLocations
              .map((loc) => `${loc.pickupLocation} (${loc.city} - ${loc.pinCode})`)
              .join(' • ')}
          </div>
        )}

        <form
          onSubmit={handleCheckServiceability}
          style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}
        >
          <input
            type="text"
            value={pickupPin}
            onChange={(e) => setPickupPin(e.target.value)}
            placeholder="Pickup Pincode"
            style={{ ...inputStyle, width: '135px', padding: '0.45rem 0.75rem', fontSize: '0.82rem' }}
          />
          <input
            type="text"
            value={deliveryPin}
            onChange={(e) => setDeliveryPin(e.target.value)}
            placeholder="Check Delivery Pincode (e.g. 110001)"
            style={{ ...inputStyle, flex: '1 1 200px', padding: '0.45rem 0.75rem', fontSize: '0.82rem' }}
          />
          <button
            type="submit"
            disabled={checkingService}
            className="btn-primary"
            style={{ padding: '0.48rem 0.95rem', fontSize: '0.8rem' }}
          >
            {checkingService ? 'Checking...' : 'Check Courier Rates'}
          </button>
        </form>

        {serviceability && (
          <div style={{ fontSize: '0.8rem', color: 'var(--forest-800)', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {serviceability.couriers?.length > 0 ? (
              serviceability.couriers.map((c, idx) => (
                <span
                  key={`${c.name}-${idx}`}
                  style={{
                    padding: '0.28rem 0.65rem',
                    borderRadius: '10px',
                    background: 'var(--bg-parchment)',
                    border: '1px solid var(--border-warm)',
                  }}
                >
                  <strong>{c.name}</strong>: ₹{c.rate} ({c.etd})
                </span>
              ))
            ) : (
              <span style={{ color: '#9c2b2b' }}>No couriers available for this pincode.</span>
            )}
          </div>
        )}
      </div>
      {/* Incoming vs Order History Tabs & Summary */}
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
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
          {[
            { id: 'incoming', label: `Incoming Orders (${counts.incoming})`, icon: Clock },
            { id: 'history', label: `Order History (${counts.history})`, icon: History },
            { id: 'all', label: `All Orders (${counts.all})`, icon: PackageCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = orderView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setOrderView(tab.id);
                  setStatusFilter('all');
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.55rem 1rem',
                  borderRadius: '999px',
                  border: active ? '1.5px solid #143d29' : '1px solid var(--border-warm)',
                  background: active ? '#143d29' : 'var(--bg-ivory)',
                  color: active ? '#f6dfad' : 'var(--forest-800)',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                }}
              >
                <Icon size={15} />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', fontSize: '0.82rem', color: 'var(--ink-700)' }}>
          <span>
            <strong>In Transit:</strong> {counts.inTransit}
          </span>
          <span>
            <strong>Delivered:</strong> {counts.delivered}
          </span>
        </div>
      </div>

      {/* Filters Bar */}
      <div
        style={{
          ...cardBox,
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.8rem',
          alignItems: 'center',
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 220px' }}>
          <Search
            size={16}
            color="#6e6659"
            style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, customer, phone, AWB..."
            style={{ ...inputStyle, paddingLeft: '2.3rem' }}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ ...inputStyle, width: 'auto', minWidth: '140px' }}
        >
          <option value="all">All Order Status</option>
          <option value="placed">Placed</option>
          <option value="packed">Packed</option>
          <option value="shipped">Shipped</option>
          <option value="in_transit">In Transit</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          style={{ ...inputStyle, width: 'auto', minWidth: '140px' }}
        >
          <option value="all">All Payments</option>
          <option value="paid">Paid</option>
          <option value="pending">Pending</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      {/* Orders List */}
      {filtered.length === 0 ? (
        <div style={cardBox}>No matching orders found.</div>
      ) : (
        filtered.map((order) => {
          const isOpen = expandedId === order._id;
          const os = STATUS_COLORS[order.orderStatus] || STATUS_COLORS.placed;
          const ps = STATUS_COLORS[order.paymentStatus] || STATUS_COLORS.pending;

          return (
            <div key={order._id} style={cardBox}>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '1rem',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '1.1rem', color: 'var(--forest-800)' }}>
                      #{order.orderNumber}
                    </strong>
                    <span
                      style={{
                        padding: '0.2rem 0.6rem',
                        borderRadius: '999px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        background: os.bg,
                        color: os.text,
                      }}
                    >
                      {order.orderStatus}
                    </span>
                    <span
                      style={{
                        padding: '0.2rem 0.6rem',
                        borderRadius: '999px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        background: ps.bg,
                        color: ps.text,
                      }}
                    >
                      {order.paymentMethod?.toUpperCase()} • {order.paymentStatus}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.88rem', color: 'var(--ink-900)', marginTop: '0.35rem' }}>
                    {order.shippingAddress?.fullName} • {order.shippingAddress?.phone} •{' '}
                    <span style={{ color: 'var(--ink-500)' }}>{order.shippingAddress?.email}</span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)', marginTop: '0.2rem' }}>
                    {order.shippingAddress?.city}, {order.shippingAddress?.state} -{' '}
                    {order.shippingAddress?.pincode} •{' '}
                    {new Date(order.createdAt).toLocaleString('en-IN')}
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700, fontSize: '1.2rem', color: 'var(--forest-800)' }}>
                    ₹{order.totalAmount}
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : order._id)}
                    style={{
                      marginTop: '0.35rem',
                      background: 'var(--bg-parchment)',
                      border: '1px solid var(--border-warm)',
                      borderRadius: '999px',
                      padding: '0.3rem 0.75rem',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      color: 'var(--forest-800)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                    }}
                  >
                    {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    {isOpen ? 'Hide Details' : `View ${order.items?.length || 0} Item(s)`}
                  </button>
                </div>
              </div>

              {/* Expanded Details */}
              {isOpen && (
                <div
                  style={{
                    marginTop: '1rem',
                    padding: '1rem',
                    borderRadius: '14px',
                    background: 'var(--bg-ivory)',
                    border: '1px solid var(--border-warm)',
                    display: 'grid',
                    gap: '0.9rem',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--ink-500)', marginBottom: '0.45rem' }}>
                      ORDERED ITEMS
                    </div>
                    <div style={{ display: 'grid', gap: '0.4rem' }}>
                      {(order.items || []).map((item, idx) => (
                        <div
                          key={`${item.productId}-${idx}`}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: '0.86rem',
                          }}
                        >
                          <span>
                            <strong>{item.name}</strong> ({item.size}) × {item.qty}
                          </span>
                          <span style={{ fontWeight: 700 }}>₹{item.price * item.qty}</span>
                        </div>
                      ))}
                    </div>
                    <div
                      style={{
                        borderTop: '1px dashed var(--border-warm)',
                        marginTop: '0.5rem',
                        paddingTop: '0.45rem',
                        fontSize: '0.82rem',
                        color: 'var(--ink-700)',
                        display: 'flex',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span>
                        Subtotal: ₹{order.subtotal} • Shipping: ₹{order.shippingFee}
                      </span>
                      <strong>Total: ₹{order.totalAmount}</strong>
                    </div>
                  </div>

                  <div style={{ fontSize: '0.83rem', color: 'var(--ink-700)' }}>
                    <MapPin size={14} style={{ display: 'inline', verticalAlign: 'middle' }} />{' '}
                    <strong>Full Address:</strong> {order.shippingAddress?.addressLine},{' '}
                    {order.shippingAddress?.city}, {order.shippingAddress?.state} -{' '}
                    {order.shippingAddress?.pincode}
                  </div>

                  {order.paymentInfo?.razorpayPaymentId && (
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-500)' }}>
                      Razorpay Order: <code>{order.paymentInfo.razorpayOrderId}</code> • Payment:{' '}
                      <code>{order.paymentInfo.razorpayPaymentId}</code>
                    </div>
                  )}
                </div>
              )}

              {/* Actions Footer */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.8rem',
                  marginTop: '0.9rem',
                  paddingTop: '0.8rem',
                  borderTop: '1px solid var(--border-warm)',
                }}
              >
                <div style={{ fontSize: '0.83rem' }}>
                  <strong>Shiprocket:</strong>{' '}
                  {order.shiprocketInfo?.synced ? (
                    <span style={{ color: '#1e5439', fontWeight: 600 }}>
                      AWB {order.shiprocketInfo.awbCode || order.shiprocketInfo.shipmentId} (
                      {order.shiprocketInfo.courierName})
                    </span>
                  ) : (
                    <span style={{ color: '#9c4a2b' }}>
                      {order.shiprocketInfo?.statusText || 'Not Dispatched'}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                  <select
                    disabled={busyId === order._id}
                    value={order.orderStatus}
                    onChange={(e) => handleStatusUpdate(order._id, { orderStatus: e.target.value })}
                    style={{ ...inputStyle, width: 'auto', padding: '0.4rem 0.7rem', fontSize: '0.8rem' }}
                    aria-label="Order status"
                  >
                    <option value="placed">placed</option>
                    <option value="packed">packed</option>
                    <option value="shipped">shipped</option>
                    <option value="in_transit">in_transit</option>
                    <option value="delivered">delivered</option>
                    <option value="cancelled">cancelled</option>
                  </select>

                  <select
                    disabled={busyId === order._id}
                    value={order.paymentStatus}
                    onChange={(e) => handleStatusUpdate(order._id, { paymentStatus: e.target.value })}
                    style={{ ...inputStyle, width: 'auto', padding: '0.4rem 0.7rem', fontSize: '0.8rem' }}
                    aria-label="Payment status"
                  >
                    <option value="pending">pending</option>
                    <option value="paid">paid</option>
                    <option value="failed">failed</option>
                  </select>

                  {!order.shiprocketInfo?.synced ? (
                    <button
                      type="button"
                      disabled={busyId === order._id}
                      onClick={() => handlePushShiprocket(order._id)}
                      className="btn-gold"
                      style={{ padding: '0.45rem 0.85rem', fontSize: '0.78rem' }}
                    >
                      <Truck size={14} /> Push Shiprocket
                    </button>
                  ) : (
                    <>
                      {!order.shiprocketInfo?.awbCode && (
                        <button
                          type="button"
                          disabled={busyId === order._id}
                          onClick={() => handleAssignAwb(order._id)}
                          className="btn-gold"
                          style={{ padding: '0.42rem 0.78rem', fontSize: '0.76rem' }}
                        >
                          <Tag size={13} /> Assign AWB
                        </button>
                      )}
                      {!order.shiprocketInfo?.pickupScheduled && (
                        <button
                          type="button"
                          disabled={busyId === order._id}
                          onClick={() => handleRequestPickup(order._id)}
                          className="btn-outline"
                          style={{ padding: '0.42rem 0.78rem', fontSize: '0.76rem' }}
                        >
                          <CalendarCheck size={13} /> Schedule Pickup
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === order._id}
                        onClick={() => handleOpenDocument(order._id, 'label')}
                        className="btn-outline"
                        style={{ padding: '0.42rem 0.78rem', fontSize: '0.76rem' }}
                      >
                        <Tag size={13} /> Label
                      </button>
                      <button
                        type="button"
                        disabled={busyId === order._id}
                        onClick={() => handleOpenDocument(order._id, 'invoice')}
                        className="btn-outline"
                        style={{ padding: '0.42rem 0.78rem', fontSize: '0.76rem' }}
                      >
                        <FileText size={13} /> Invoice
                      </button>
                      {order.orderStatus !== 'cancelled' && (
                        <button
                          type="button"
                          disabled={busyId === order._id}
                          onClick={() => handleCancelShiprocket(order)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.42rem 0.75rem',
                            borderRadius: '999px',
                            border: '1px solid #f0c2c2',
                            background: '#fff5f5',
                            color: '#9c2b2b',
                            fontSize: '0.76rem',
                            fontWeight: 600,
                          }}
                        >
                          <XCircle size={13} /> Cancel SR
                        </button>
                      )}
                    </>
                  )}

                  <button
                    type="button"
                    disabled={busyId === order._id}
                    onClick={() => handleDeleteOrder(order)}
                    title="Delete Order"
                    style={{
                      background: '#fdecec',
                      border: 'none',
                      color: '#9c2b2b',
                      borderRadius: '10px',
                      padding: '0.45rem 0.65rem',
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
