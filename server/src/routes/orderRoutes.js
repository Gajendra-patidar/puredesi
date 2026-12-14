import { Router } from 'express';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Inquiry from '../models/Inquiry.js';
import { requireAdmin } from '../middleware/auth.js';
import { createShiprocketShipment, trackShiprocketAwb } from '../services/shiprocketService.js';

const router = Router();

// Public: Place Cash on Delivery (COD) order + auto-sync to Shiprocket
router.post('/cod', async (req, res) => {
  try {
    const { items, shippingAddress } = req.body;
    if (!items?.length || !shippingAddress?.fullName) {
      return res.status(400).json({ message: 'Items and shipping address are required' });
    }

    const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
    const shippingFee = subtotal >= 999 ? 0 : 79;
    const totalAmount = subtotal + shippingFee;
    const orderNumber = `PD-${Date.now().toString().slice(-6)}`;

    const order = await Order.create({
      orderNumber,
      items,
      shippingAddress,
      subtotal,
      shippingFee,
      totalAmount,
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      orderStatus: 'placed',
    });

    try {
      const srInfo = await createShiprocketShipment(order);
      order.shiprocketInfo = srInfo;
      order.orderStatus = 'shipped';
      await order.save();
    } catch (srErr) {
      order.shiprocketInfo = {
        synced: false,
        statusText: `Pending Shiprocket sync: ${srErr.message}`,
      };
      await order.save();
    }

    res.status(201).json({ order });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Public: Track order by orderNumber or AWB code
router.get('/track/:query', async (req, res) => {
  try {
    const q = req.params.query.trim();
    const order = await Order.findOne({
      $or: [{ orderNumber: q }, { 'shiprocketInfo.awbCode': q }],
    });
    if (!order) {
      return res.status(404).json({ message: 'Order or AWB not found' });
    }
    let liveTracking = null;
    if (order.shiprocketInfo?.awbCode) {
      try {
        liveTracking = await trackShiprocketAwb(order.shiprocketInfo.awbCode);
      } catch {
        liveTracking = null;
      }
    }
    res.json({ order, liveTracking });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Admin: Dashboard analytics summary
router.get('/admin/stats', requireAdmin, async (_req, res) => {
  try {
    const [orders, productCount, inquiryCount] = await Promise.all([
      Order.find().sort({ createdAt: -1 }),
      Product.countDocuments(),
      Inquiry.countDocuments(),
    ]);
    const totalRevenue = orders
      .filter((o) => o.paymentStatus === 'paid' || o.paymentMethod === 'cod')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const pendingShipments = orders.filter((o) => !o.shiprocketInfo?.synced).length;

    res.json({
      totalOrders: orders.length,
      totalRevenue,
      productCount,
      inquiryCount,
      pendingShipments,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Admin: List all orders
router.get('/', requireAdmin, async (_req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Admin: Update order status
router.patch('/:id/status', requireAdmin, async (req, res) => {
  try {
    const { orderStatus, paymentStatus } = req.body;
    const update = {};
    if (orderStatus) update.orderStatus = orderStatus;
    if (paymentStatus) update.paymentStatus = paymentStatus;
    const order = await Order.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!order) return res.status(404).json({ message: 'Order not found' });
    res.json(order);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Admin: Manually push/retry Shiprocket dispatch
router.post('/:id/shiprocket', requireAdmin, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    const srInfo = await createShiprocketShipment(order);
    order.shiprocketInfo = srInfo;
    order.orderStatus = 'shipped';
    await order.save();
    res.json(order);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
