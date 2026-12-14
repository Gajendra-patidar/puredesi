import axios from 'axios';

const SHIPROCKET_BASE = 'https://apiv2.shiprocket.in/v1/external';
let cachedToken = null;
let tokenExpiresAt = 0;

function isConfigured() {
  return Boolean(process.env.SHIPROCKET_EMAIL && process.env.SHIPROCKET_PASSWORD);
}

async function getShiprocketToken() {
  if (cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }
  const { data } = await axios.post(`${SHIPROCKET_BASE}/auth/login`, {
    email: process.env.SHIPROCKET_EMAIL,
    password: process.env.SHIPROCKET_PASSWORD,
  });
  cachedToken = data.token;
  // Shiprocket tokens remain valid ~10 days; refresh every 24h
  tokenExpiresAt = Date.now() + 24 * 60 * 60 * 1000;
  return cachedToken;
}

export async function createShiprocketShipment(order) {
  if (!isConfigured()) {
    const mockShipmentId = `SR-SHP-${Math.floor(100000 + Math.random() * 900000)}`;
    const mockAwb = `PD${Math.floor(100000000 + Math.random() * 900000000)}`;
    return {
      synced: true,
      shiprocketOrderId: `SR-ORD-${order.orderNumber}`,
      shipmentId: mockShipmentId,
      awbCode: mockAwb,
      courierName: 'Delhivery Surface (Sandbox)',
      trackingUrl: `https://shiprocket.co/tracking/${mockAwb}`,
      statusText: 'Pickup Scheduled (Sandbox)',
      mode: 'sandbox',
    };
  }

  const token = await getShiprocketToken();
  const headers = { Authorization: `Bearer ${token}` };

  const [firstName, ...rest] = (order.shippingAddress.fullName || 'Pure Desi Customer').split(' ');
  const lastName = rest.join(' ') || 'Customer';

  const payload = {
    order_id: order.orderNumber,
    order_date: new Date().toISOString().slice(0, 16).replace('T', ' '),
    pickup_location: process.env.SHIPROCKET_PICKUP_LOCATION || 'Primary',
    billing_customer_name: firstName,
    billing_last_name: lastName,
    billing_address: order.shippingAddress.addressLine,
    billing_city: order.shippingAddress.city,
    billing_pincode: order.shippingAddress.pincode,
    billing_state: order.shippingAddress.state,
    billing_country: 'India',
    billing_email: order.shippingAddress.email,
    billing_phone: order.shippingAddress.phone,
    shipping_is_billing: true,
    order_items: order.items.map((item) => ({
      name: `${item.name} (${item.size})`,
      sku: `${item.productId}-${item.size}`.replace(/\s+/g, '-'),
      units: item.qty,
      selling_price: item.price,
    })),
    payment_method: order.paymentMethod === 'cod' ? 'COD' : 'Prepaid',
    sub_total: order.totalAmount,
    length: 18,
    breadth: 14,
    height: 14,
    weight: Math.max(0.5, order.items.reduce((s, i) => s + i.qty * 0.6, 0)),
  };

  const { data: created } = await axios.post(`${SHIPROCKET_BASE}/orders/create/adhoc`, payload, {
    headers,
  });

  let awbCode = created.awb_code || '';
  let courierName = created.courier_name || 'Shiprocket Assigned Courier';

  if (created.shipment_id && !awbCode) {
    try {
      const { data: awbRes } = await axios.post(
        `${SHIPROCKET_BASE}/courier/assign/awb`,
        { shipment_id: created.shipment_id },
        { headers }
      );
      awbCode = awbRes?.response?.data?.awb_code || '';
      courierName = awbRes?.response?.data?.courier_name || courierName;
    } catch {
      // AWB can be assigned later from Shiprocket / Admin panel if courier rate is pending
    }
  }

  return {
    synced: true,
    shiprocketOrderId: String(created.order_id || ''),
    shipmentId: String(created.shipment_id || ''),
    awbCode,
    courierName,
    trackingUrl: awbCode ? `https://shiprocket.co/tracking/${awbCode}` : '',
    statusText: awbCode ? 'AWB Generated • Ready for Pickup' : 'Order Created in Shiprocket',
    mode: 'live',
  };
}

export async function trackShiprocketAwb(awbCode) {
  if (!isConfigured() || !awbCode || awbCode.startsWith('PD')) {
    return {
      awbCode,
      currentStatus: 'In Transit — Bilona Glass-Safe Parcel',
      mode: 'sandbox',
    };
  }
  const token = await getShiprocketToken();
  const { data } = await axios.get(`${SHIPROCKET_BASE}/courier/track/awb/${awbCode}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return { ...data, mode: 'live' };
}
