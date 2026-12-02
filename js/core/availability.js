import { loadPublishedProducts } from "./catalogue-source.js";

// Prototype availability checks. Django must recheck and reserve stock atomically.
export const latestProduct = (id) =>
  loadPublishedProducts().find((p) => p.id === id);
export const stockLimit = (p) =>
  Number.isInteger(p?.stock) ? Math.max(0, Math.min(99, p.stock)) : 99;
export const outOfStock = (p) =>
  Boolean(p && Number.isInteger(p.stock) && p.stock <= 0);
export function purchaseError(p, quantity) {
  if (!p)
    return "This product is no longer available. Remove it from your cart.";
  if (outOfStock(p))
    return `${p.name} is out of stock. Remove it from your cart before checking out.`;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > stockLimit(p))
    return `Choose a whole quantity from 1 to ${stockLimit(p)} for ${p.name}.`;
  return "";
}
