import mongoose from 'mongoose';

const variantSchema = new mongoose.Schema(
  {
    size: { type: String, required: true },
    price: { type: Number, required: true },
    mrp: { type: Number, required: true },
    stock: { type: Number, default: 50 },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    hindiTag: { type: String, default: '' },
    category: { type: String, required: true },
    badge: { type: String, default: 'Pure Bilona' },
    rating: { type: Number, default: 4.9 },
    reviews: { type: Number, default: 0 },
    shortDesc: { type: String, required: true },
    description: { type: String, required: true },
    image: { type: String, required: true },
    variants: { type: [variantSchema], required: true },
    highlights: { type: [String], default: [] },
    batchNo: { type: String, default: 'PD-2612' },
    smokePoint: { type: String, default: '250°C' },
    nutrition: { type: Map, of: String, default: {} },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Product', productSchema);
