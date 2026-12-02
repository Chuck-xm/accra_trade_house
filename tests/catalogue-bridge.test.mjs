import { test } from "node:test";
import assert from "node:assert/strict";
import { products as sampleProducts } from "../js/data/catalogue.js";
import { seedProducts, saveProduct } from "../js/admin/store.js";
const memory = new Map();
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
};
let adminProducts = seedProducts();
adminProducts = saveProduct(
  adminProducts,
  { ...adminProducts[0], status: "Archived" },
  1,
);
adminProducts = saveProduct(adminProducts, {
  ...adminProducts[1],
  name: "New <handmade> product",
  producer: 'Maker "A"',
  price: 123.45,
  status: "Published",
  imageUpload: "data:image/jpeg;base64,/9j/AA==",
});
const added = adminProducts.at(-1);
const bridge = await import("../js/core/catalogue-source.js");
const { productFromSearch } = await import("../js/features/product-details.js");
const { cartLines, normalizeCart, cartSubtotal } =
  await import("../js/core/cart.js");
const { productCard } = await import("../js/components/product-card.js");

test("temporary bridge exposes published admin additions and hides drafts and archived listings", () => {
  assert.ok(bridge.products.some((p) => p.id === added.id));
  assert.ok(!bridge.products.some((p) => p.id === 1));
  assert.ok(!bridge.products.some((p) => p.status === "Draft"));
  assert.equal(productFromSearch(`?id=${added.id}`).price, 123.45);
  assert.equal(productFromSearch("?id=1"), null);
  assert.equal(sampleProducts[0].status, undefined);
});
test("new admin product works in product links, thumbnails and canonical cart pricing", () => {
  const product = productFromSearch(`?id=${added.id}`);
  assert.ok(product.description);
  assert.ok(product.moq);
  const card = productCard(product);
  assert.match(card, new RegExp(`product.html\\?id=${added.id}`));
  assert.match(card, /data:image\/jpeg;base64/);
  assert.match(card, /New &lt;handmade&gt; product/);
  assert.doesNotMatch(card, /<handmade>/);
  const cart = normalizeCart([
    { productId: added.id, quantity: 2 },
    { productId: 1, quantity: 1 },
  ]);
  assert.equal(cart.length, 1);
  assert.equal(cartLines(cart)[0].product.id, added.id);
  assert.equal(cartSubtotal(cart), 246.9);
});
test("bridge respects published edits and recovers when browser data is unavailable or invalid", () => {
  const edited = saveProduct(
    adminProducts,
    { ...added, price: 150, name: "Edited listing" },
    added.id,
  );
  assert.equal(
    bridge.loadPublishedProducts().find((p) => p.id === added.id).price,
    150,
  );
  memory.set(
    "ath-admin-products",
    JSON.stringify(edited.map((p) => ({ ...p, status: "Draft" }))),
  );
  assert.deepEqual(bridge.loadPublishedProducts(), []);
  memory.set(
    "ath-admin-products",
    JSON.stringify([{ id: 1, name: "Invalid" }]),
  );
  assert.equal(bridge.loadPublishedProducts(), sampleProducts);
  memory.delete("ath-admin-products");
  assert.equal(bridge.loadPublishedProducts(), sampleProducts);
});
