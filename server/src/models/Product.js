import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 40 },
    barcode: { type: String, trim: true, maxlength: 40 },
    category: { type: String, required: true, trim: true, maxlength: 60 },
    unit: { type: String, default: 'pcs', trim: true, maxlength: 20 },
    costPrice: { type: Number, required: true, min: 0 },
    salePrice: { type: Number, required: true, min: 0 },
    stock: { type: Number, default: 0, min: 0 },
    reorderLevel: { type: Number, default: 10, min: 0 },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier' },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);
productSchema.index({ name: 'text', sku: 'text', barcode: 'text' });
productSchema.index({ category: 1, active: 1 });

export const Product = mongoose.model('Product', productSchema);
