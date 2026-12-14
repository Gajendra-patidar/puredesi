import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true },
    name: { type: String, required: true },
    size: { type: String, required: true },
    price: { type: Number, required: true },
    qty: { type: Number, required: true, min: 1 },
    image: { type: String },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    items: { type: [orderItemSchema], required: true },
    shippingAddress: {
      fullName: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, required: true },
      addressLine: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, required: true },
      pincode: { type: String, required: true },
    },
    subtotal: { type: Number, required: true },
    shippingFee: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    paymentMethod: { type: String, enum: ['razorpay', 'cod'], required: true },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed'],
      default: 'pending',
    },
    paymentInfo: {
      razorpayOrderId: String,
      razorpayPaymentId: String,
      razorpaySignature: String,
      mode: { type: String, default: 'live' },
    },
    orderStatus: {
      type: String,
      enum: ['placed', 'packed', 'shipped', 'in_transit', 'delivered', 'cancelled'],
      default: 'placed',
    },
    shiprocketInfo: {
      synced: { type: Boolean, default: false },
      shiprocketOrderId: String,
      shipmentId: String,
      awbCode: String,
      courierName: String,
      trackingUrl: String,
      statusText: { type: String, default: 'Awaiting Dispatch' },
      mode: { type: String, default: 'live' },
    },
  },
  { timestamps: true }
);

export default mongoose.model('Order', orderSchema);
