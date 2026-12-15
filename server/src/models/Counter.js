import mongoose from 'mongoose';

/** Atomic sequence numbers (e.g. invoice numbers) that never repeat. */
const counterSchema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } }, { versionKey: false });
counterSchema.statics.next = async function next(name) {
  const doc = await this.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return doc.seq;
};

export const Counter = mongoose.model('Counter', counterSchema);
