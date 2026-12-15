import mongoose from 'mongoose';

const lineSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: String,
    sku: String,
    qty: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true },
    cost: { type: Number, default: 0 },
    lineTotal: { type: Number, required: true },
  },
  { _id: false },
);

const saleSchema = new mongoose.Schema(
  {
    invoiceNo: { type: String, required: true, unique: true },
    items: { type: [lineSchema], validate: [(v) => v.length > 0, 'A sale needs at least one item'] },
    subtotal: Number,
    discountPct: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    taxRate: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    total: { type: Number, required: true },
    cost: { type: Number, default: 0 },
    profit: { type: Number, default: 0 },
    itemCount: Number,
    paymentMethod: { type: String, enum: ['cash', 'card', 'bank'], default: 'cash' },
    amountTendered: Number,
    customerName: { type: String, trim: true, maxlength: 80 },
    customerPhone: { type: String, trim: true, maxlength: 30 },
    cashier: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['completed', 'voided'], default: 'completed', index: true },
    voidReason: String,
    voidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    voidedAt: Date,
  },
  { timestamps: true },
);
saleSchema.index({ createdAt: -1 });

export const Sale = mongoose.model('Sale', saleSchema);
