import mongoose from 'mongoose';

const supplierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    contactName: { type: String, trim: true, maxlength: 80 },
    phone: { type: String, trim: true, maxlength: 30 },
    email: { type: String, trim: true, lowercase: true, maxlength: 120 },
    address: { type: String, trim: true, maxlength: 300 },
    notes: { type: String, trim: true, maxlength: 1000 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);
supplierSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

export const Supplier = mongoose.model('Supplier', supplierSchema);
