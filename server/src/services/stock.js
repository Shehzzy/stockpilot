import { Product } from '../models/Product.js';
import { StockMovement } from '../models/StockMovement.js';
import { ApiError, notFound } from '../utils/ApiError.js';

/**
 * Changes a product's stock atomically and records the movement.
 * Decreases use a conditional update (stock >= qty) so two cashiers can
 * never sell the same last unit: one of them gets a 409 instead.
 */
export async function changeStock({ productId, delta, type, user, unitCost, reference, note, sale }) {
  const update = { $inc: { stock: delta } };
  if (type === 'purchase' && unitCost !== undefined) update.$set = { costPrice: unitCost };
  const filter = delta < 0 ? { _id: productId, stock: { $gte: -delta } } : { _id: productId };
  const product = await Product.findOneAndUpdate(filter, update, { new: true });
  if (!product) {
    const exists = await Product.findById(productId).select('name stock');
    if (!exists) throw notFound('Product');
    throw new ApiError(409, `Not enough stock for ${exists.name}: ${exists.stock} available`);
  }
  await StockMovement.create({ product: product._id, type, qty: delta, stockAfter: product.stock, unitCost, reference, note, sale, user });
  return product;
}

/** Best-effort undo used when a multi-item operation fails halfway. */
export async function revertStock(changes) {
  await Promise.all(changes.map(({ productId, delta }) => Product.updateOne({ _id: productId }, { $inc: { stock: -delta } })));
}
