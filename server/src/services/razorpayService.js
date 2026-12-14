import Razorpay from 'razorpay';
import crypto from 'crypto';

function isConfigured() {
  const key = process.env.RAZORPAY_KEY_ID || '';
  const secret = process.env.RAZORPAY_KEY_SECRET || '';
  return Boolean(key && secret && !key.includes('placeholder') && !secret.includes('placeholder'));
}

export function getRazorpayPublicConfig() {
  return {
    configured: isConfigured(),
    keyId: isConfigured() ? process.env.RAZORPAY_KEY_ID : 'rzp_test_puredesi_sandbox',
    mode: isConfigured() ? 'live' : 'sandbox',
  };
}

export async function createRazorpayOrder(amountInRupees, receiptId) {
  const amountPaise = Math.round(amountInRupees * 100);

  if (!isConfigured()) {
    return {
      id: `order_sandbox_${Date.now()}`,
      amount: amountPaise,
      currency: 'INR',
      receipt: receiptId,
      mode: 'sandbox',
    };
  }

  const instance = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });

  const order = await instance.orders.create({
    amount: amountPaise,
    currency: 'INR',
    receipt: receiptId,
    payment_capture: 1,
  });

  return { ...order, mode: 'live' };
}

export function verifyRazorpaySignature({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) {
  if (!isConfigured()) {
    return Boolean(razorpay_order_id && razorpay_payment_id);
  }

  const body = `${razorpay_order_id}|${razorpay_payment_id}`;
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(body)
    .digest('hex');

  return expected === razorpay_signature;
}
