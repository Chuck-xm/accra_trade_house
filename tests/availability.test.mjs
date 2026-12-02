import { test } from "node:test";
import assert from "node:assert/strict";
import { seedProducts, saveProduct } from "../js/admin/store.js";
const memory = new Map(),
  elements = new Map();
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
};
function element(key) {
  if (!elements.has(key))
    elements.set(key, {
      innerHTML: "",
      textContent: "",
      hidden: false,
      disabled: false,
      querySelector: element,
      addEventListener() {},
      setAttribute() {},
      classList: { toggle() {} },
    });
  return elements.get(key);
}
globalThis.document = {
  querySelector: element,
  querySelectorAll: () => [],
  dispatchEvent() {},
  addEventListener() {},
};
let admin = seedProducts();
admin = saveProduct(admin, { ...admin[0], stock: 0 }, 1);
admin = saveProduct(admin, { ...admin[1], stock: 2 }, 2);
const { products } = await import("../js/core/catalogue-source.js");
const { productCard } = await import("../js/components/product-card.js");
const { productPageMarkup } = await import("../js/features/product-page.js");
const { addToCart } = await import("../js/features/cart.js");
const { state } = await import("../js/core/state.js");
const { placeRetailOrder } = await import("../js/features/retail-orders.js");
const { renderCart } = await import("../js/features/cart-page.js");
const details = {
  name: "Demo",
  email: "demo@example.com",
  fulfilment: "Pickup",
};
test("out-of-stock products are labelled with disabled purchase controls", () => {
  const soldOut = products.find((p) => p.id === 1);
  assert.match(productCard(soldOut), /Out of stock/);
  assert.match(productCard(soldOut), /data-add-cart="1"[^>]*disabled/);
  assert.match(productPageMarkup(soldOut), /data-add-cart="1"[^>]*disabled/);
  assert.equal(addToCart(1, 1).ok, false);
  assert.deepEqual(state.cart, []);
});
test("cart respects stock quantities and blocks checkout when admin stock changes", () => {
  assert.equal(addToCart(2, 3).ok, false);
  assert.equal(addToCart(2, 2).ok, true);
  admin = saveProduct(admin, { ...admin.find((p) => p.id === 2), stock: 0 }, 2);
  assert.equal(addToCart(2, 1).ok, false);
  const result = placeRetailOrder(details);
  assert.equal(result.ok, false);
  assert.match(result.error, /out of stock/);
  assert.equal(state.cart[0].quantity, 2);
  assert.equal(memory.has("ath-records"), false);
  renderCart();
  assert.equal(element("#checkout-submit").disabled, true);
  assert.match(element("#cart-lines").innerHTML, /out of stock/);
  assert.equal(element("#cart-stock-warning").hidden, false);
});
test("restocking enables checkout and the latest admin price is used", () => {
  admin = saveProduct(admin, { ...admin.find((p) => p.id === 2), stock: 1 }, 2);
  assert.equal(placeRetailOrder(details).ok, false);
  admin = saveProduct(
    admin,
    { ...admin.find((p) => p.id === 2), stock: 2, price: 300 },
    2,
  );
  renderCart();
  assert.equal(element("#checkout-submit").disabled, false);
  const result = placeRetailOrder(details);
  assert.equal(result.ok, true);
  assert.equal(result.order.data.subtotal, 600);
});
