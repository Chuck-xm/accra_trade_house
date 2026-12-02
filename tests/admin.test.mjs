import { test } from "node:test";
import assert from "node:assert/strict";
import { products as publicProducts } from "../js/data/catalogue.js";
import {
  seedProducts,
  loadProducts,
  saveProduct,
  queryProducts,
  paginate,
  productCSV,
  loadRecords,
  saveRecordStatus,
  recordStatus,
} from "../js/admin/store.js";
import { productRows } from "../js/admin/products.js";
import { renderRecords, recordDetails } from "../js/admin/records.js";
const memory = new Map();
let blocked = false;
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => {
    if (blocked) throw new Error("Quota");
    memory.set(key, value);
  },
};
test("admin product edits persist separately from the public catalogue", () => {
  const seed = seedProducts();
  const original = publicProducts[0].name;
  const next = saveProduct(
    seed,
    { ...seed[0], name: "Admin preview name", stock: "9", price: "65.25" },
    seed[0].id,
  );
  assert.equal(next[0].stock, 9);
  assert.equal(loadProducts()[0].name, "Admin preview name");
  assert.equal(publicProducts[0].name, original);
  assert.equal(seed[0].name, original);
  const added = saveProduct(next, {
    ...seed[0],
    name: "New listing",
    status: "Draft",
  });
  assert.equal(added.length, seed.length + 1);
  assert.equal(new Set(added.map((p) => p.id)).size, added.length);
});
test("admin validates prices, integer stock and categories and retains state on failed saves", () => {
  const seed = seedProducts();
  for (const invalid of [
    { price: -1 },
    { price: "" },
    { price: Infinity },
    { stock: 1.5 },
    { stock: -1 },
    { category: "Unknown" },
    { status: "Anything" },
    { image: "../../secret" },
    { name: " " },
  ])
    assert.throws(() => saveProduct(seed, { ...seed[0], ...invalid }, 1));
  const before = memory.get("ath-admin-products");
  blocked = true;
  assert.throws(
    () => saveProduct(seed, { ...seed[0], stock: 99 }, 1),
    /Unable to save/,
  );
  blocked = false;
  assert.equal(memory.get("ath-admin-products"), before);
  assert.equal(seed[0].stock, 42);
});
test("malformed saved products recover and filters and pagination handle larger catalogues", () => {
  memory.set("ath-admin-products", '{"not":"an array"}');
  assert.equal(loadProducts().length, publicProducts.length);
  memory.set("ath-admin-products", JSON.stringify([{ id: 1, stock: -1 }]));
  assert.equal(loadProducts().length, publicProducts.length);
  const seed = seedProducts();
  assert.equal(queryProducts(seed, { query: seed[0].producer }).length, 1);
  assert.ok(
    queryProducts(seed, { stock: "low" }).every(
      (p) => p.stock > 0 && p.stock <= 10,
    ),
  );
  assert.ok(queryProducts(seed, { stock: "out" }).every((p) => p.stock === 0));
  const many = Array.from({ length: 500 }, (_, i) => ({
    ...seed[0],
    id: i + 1,
  }));
  assert.equal(paginate(many, 1, 8).rows.length, 8);
  assert.equal(paginate(many, 100, 8).page, 63);
  assert.equal(paginate(many, 63, 8).rows.length, 4);
  assert.equal(paginate([], 12, 8).page, 1);
});
test("admin tables escape listing text and CSV export neutralises formulas", () => {
  const malicious = {
    ...seedProducts()[0],
    name: '<img onerror="alert(1)">',
    producer: "=SUM(1,2)",
  };
  const html = productRows([malicious]);
  assert.doesNotMatch(html, /<img onerror/);
  assert.match(html, /&lt;img/);
  const csv = productCSV([malicious]);
  assert.match(csv, /'=SUM/);
  assert.match(csv, /""alert/);
});
test("orders and enquiries use local storefront records with independent review status", () => {
  const order = {
    id: "ATH-R-DEMO",
    type: "Retail order",
    created: "2026-12-01T10:00:00Z",
    data: {
      name: "Demo buyer",
      items: [{ name: "Basket", quantity: 2 }],
      subtotal: 560,
    },
  };
  const enquiry = {
    id: "ATH-Q-DEMO",
    type: "Product enquiry",
    data: { name: "<script>unsafe</script>" },
  };
  memory.set("ath-records", JSON.stringify([order, enquiry, null]));
  const records = loadRecords();
  assert.equal(records.length, 2);
  const original = memory.get("ath-records");
  saveRecordStatus(order.id, "In review");
  assert.equal(recordStatus(order.id), "In review");
  assert.equal(memory.get("ath-records"), original);
  assert.throws(() => saveRecordStatus(order.id, "Paid"));
  assert.match(renderRecords(records, true), /ATH-R-DEMO/);
  assert.doesNotMatch(renderRecords(records, true), /ATH-Q-DEMO/);
  assert.match(renderRecords([], false), /inbox is clear/);
  assert.doesNotMatch(recordDetails(enquiry), /<script>/);
});

test("date-added sorting supports both directions and legacy products without dates", () => {
  const base = seedProducts()[0];
  const list = [
    { ...base, id: 2, createdAt: null },
    { ...base, id: 4, createdAt: "2026-12-01T12:00:00Z" },
    { ...base, id: 1 },
    { ...base, id: 3, createdAt: "2026-12-01T09:00:00Z" },
  ];
  assert.deepEqual(
    queryProducts(list, { sort: "newest" }).map((p) => p.id),
    [4, 3, 2, 1],
  );
  assert.deepEqual(
    queryProducts(list, { sort: "oldest" }).map((p) => p.id),
    [1, 2, 3, 4],
  );
  assert.equal(list[0].id, 2);
});

test("new products retain their creation date after editing and reloading", () => {
  const seed = seedProducts();
  const added = saveProduct(seed, { ...seed[0], name: "Dated addition" });
  const product = added.at(-1);
  assert.ok(Number.isFinite(Date.parse(product.createdAt)));
  const edited = saveProduct(
    added,
    { ...product, name: "Edited addition", createdAt: "2000-01-01T00:00:00Z" },
    product.id,
  );
  assert.equal(edited.at(-1).createdAt, product.createdAt);
  assert.equal(loadProducts().at(-1).createdAt, product.createdAt);
});
