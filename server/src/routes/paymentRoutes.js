import { Router } from 'express';
import Order from '../models/Order.js';
import {
  createRazorpayOrder,
  getRazorpayPublicConfig,
  verifyRazorpaySignature,
} from '../services/razorpayService.js';
import { createShiprocketShipment } from '../services/shiprocketService.js';

const router = Router();

router.get('/config', (_req, res) => {
  res.json(getRazorpayPublicConfig());
});

router.post('/razorpay/create-order', async (req, res) => {
  try {
    const { items, shippingAddress } = req.body;
    if (!items?.length || !shippingAddress?.fullName) {
      return res.status(400).json({ message: 'Items and shipping address are required' });
    }

    const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
    const shippingFee = subtotal >= 999 ? 0 : 79;
    const totalAmount = subtotal + shippingFee;
    const orderNumber = `PD-${Date.now().toString().slice(-6)}`;

    const rzpOrder = await createRazorpayOrder(totalAmount, orderNumber);

    const order = await Order.create({
      orderNumber,
      items,
      shippingAddress,
      subtotal,
      shippingFee,
      totalAmount,
      paymentMethod: 'razorpay',
      paymentStatus: 'pending',
      paymentInfo: {
        razorpayOrderId: rzpOrder.id,
        mode: rzpOrder.mode,
      },
    });

    res.status(201).json({
      order,
      razorpayOrder: rzpOrder,
      config: getRazorpayPublicConfig(),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/razorpay/verify', async (req, res) => {
  try {
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    const valid = verifyRazorpaySignature({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    });

    if (!valid) {
      await Order.findByIdAndUpdate(orderId, { paymentStatus: 'failed' });
      return res.status(400).json({ message: 'Razorpay signature verification failed' });
    }

    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    order.paymentStatus = 'paid';
    order.orderStatus = 'packed';
    order.paymentInfo = {
      ...order.paymentInfo,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature || 'sandbox_verified',
    };

    // Automatically push paid order to Shiprocket for delivery
    try {
      const srInfo = await createShiprocketShipment(order);
      order.shiprocketInfo = srInfo;
      order.orderStatus = 'shipped';
    } catch (srErr) {
      order.shiprocketInfo = {
        synced: false,
        statusText: `Shiprocket sync pending: ${srErr.message}`,
      };
    }

    await order.save();
    res.json({ verified: true, order });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
