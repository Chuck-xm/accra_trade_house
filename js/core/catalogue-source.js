/* TEMPORARY ADMIN → MARKETPLACE BRIDGE — REMOVE FOR DJANGO
 * Browser-only prototype: admin and marketplace must use the same browser/origin.
 * Reload marketplace/product/cart pages after an admin save to read the latest data.
 * Django takeover: replace this module with the public catalogue API/template data;
 * retain its consumer interface (products and productImage) or update imports.
 * Delete the ath-admin-products storage dependency and its validation adapter.
 * This does not provide authentication, shared inventory or server-side publishing.
 * BEGIN TEMPORARY CATALOGUE BRIDGE
 */
import { products as sampleProducts } from "../data/catalogue.js";
import { storage } from "./storage.js";
import { validateProduct } from "../admin/store.js";
import { validPhotoData } from "../admin/images.js";
import { photo } from "./utils.js";

export function loadPublishedProducts() {
  const saved = storage.get("admin-products", null);
  if (!Array.isArray(saved)) return sampleProducts;
  try {
    const ids = new Set();
    const validated = saved.map((item) => {
      if (!Number.isSafeInteger(item?.id) || item.id <= 0 || ids.has(item.id))
        throw new Error("Invalid product ID");
      ids.add(item.id);
      const original = sampleProducts.find((p) => p.id === item.id);
      const validated = validateProduct(item);
      return {
        region: "Origin to be confirmed",
        moq: "Contact ATH for wholesale quantities",
        ...original,
        ...validated,
        description:
          validated.description ||
          "Explore this Made-in-Ghana product. Contact the Trade House for specifications and wholesale details.",
        id: item.id,
      };
    });
    return validated.filter((p) => p.status === "Published");
  } catch {
    // Invalid/unavailable browser data must not break the public prototype.
    return sampleProducts;
  }
}
export const products = loadPublishedProducts();
export const productImage = (p) =>
  validPhotoData(p.imageUpload) ? p.imageUpload : photo(p.image);
// END TEMPORARY CATALOGUE BRIDGE — replace with Django catalogue/media URLs.
