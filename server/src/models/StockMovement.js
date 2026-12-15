import mongoose from 'mongoose';
import { MOVEMENT_TYPES } from '../lib/inventory.js';

/** Append-only stock ledger: every change to a product's stock is recorded here. */
const movementSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    type: { type: String, enum: MOVEMENT_TYPES, required: true },
    qty: { type: Number, required: true }, // signed: + in, - out
    stockAfter: { type: Number, required: true },
    unitCost: Number,
    reference: { type: String, trim: true, maxlength: 60 },
    note: { type: String, trim: true, maxlength: 300 },
    sale: { type: mongoose.Schema.Types.ObjectId, ref: 'Sale' },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
movementSchema.index({ createdAt: -1 });

export const StockMovement = mongoose.model('StockMovement', movementSchema);
