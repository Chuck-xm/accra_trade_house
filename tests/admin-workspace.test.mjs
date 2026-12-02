import { test } from "node:test";
import assert from "node:assert/strict";
const elements = new Map(),
  documentEvents = new Map(),
  windowEvents = new Map(),
  memory = new Map();
function element(selector) {
  if (!elements.has(selector))
    elements.set(selector, {
      innerHTML: "",
      textContent: "",
      hidden: false,
      open: false,
      value: "",
      listeners: new Map(),
      attributes: {},
      addEventListener(type, callback) {
        this.listeners.set(type, callback);
      },
      setAttribute(key, value) {
        this.attributes[key] = value;
      },
      removeAttribute(key) {
        delete this.attributes[key];
      },
      querySelector: element,
      showModal() {
        this.open = true;
      },
      close() {
        this.open = false;
      },
      focus() {},
    });
  return elements.get(selector);
}
globalThis.document = {
  querySelector: element,
  querySelectorAll: () => [],
  addEventListener: (type, callback) => documentEvents.set(type, callback),
  activeElement: { isConnected: true, focus() {} },
  title: "",
};
globalThis.window = {
  addEventListener: (type, callback) => windowEvents.set(type, callback),
};
globalThis.location = { hash: "#products" };
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
};
globalThis.FormData = class {
  constructor(form) {
    return Object.entries(form.values);
  }
};
// Toast timers must not prolong or interfere with this DOM integration adapter.
globalThis.setTimeout = () => 0;
globalThis.clearTimeout = () => {};
await import("../js/admin/app.js");
function click({ id = "", dataset = {} } = {}) {
  const button = {
    id,
    dataset,
    hasAttribute: (name) => name === "data-page" && "page" in dataset,
  };
  documentEvents.get("click")({ target: { closest: () => button } });
}
test("admin workspace renders products, filters rows, opens edit and saves valid changes", () => {
  assert.equal(element("#page-title").textContent, "Products");
  assert.match(element("#product-rows").innerHTML, /Edit/);
  element("#view-content").listeners.get("input")({
    target: { id: "product-search", value: "zz-no-product" },
  });
  assert.equal(element("#product-rows").innerHTML, "");
  assert.equal(element("#product-empty").hidden, false);
  click({ id: "reset-filters" });
  click({ dataset: { edit: "1" } });
  assert.equal(element("#admin-dialog").open, true);
  assert.match(
    element("#dialog-content").innerHTML,
    /Single-origin dark chocolate/,
  );
  element("#admin-dialog").listeners.get("submit")({
    preventDefault() {},
    target: {
      id: "product-form",
      reportValidity: () => true,
      values: {
        name: "Updated chocolate",
        producer: "Golden Pod",
        unit: "80g bar",
        category: "Food & Agriculture",
        price: "70",
        stock: "5",
        status: "Draft",
        image: "cocoa",
      },
    },
  });
  assert.equal(element("#admin-dialog").open, false);
  element("#view-content").listeners.get("input")({
    target: { id: "product-search", value: "Updated chocolate" },
  });
  assert.match(element("#product-rows").innerHTML, /Updated chocolate/);
  assert.equal(JSON.parse(memory.get("ath-admin-products"))[0].stock, 5);
});
test("admin navigation renders overview and real empty order and enquiry states", () => {
  for (const [view, title, expected] of [
    ["overview", "Overview", /Stock to keep an eye on/],
    ["orders", "Retail orders", /No retail orders yet/],
    ["enquiries", "Enquiries", /inbox is clear/],
  ]) {
    location.hash = `#${view}`;
    windowEvents.get("hashchange")();
    assert.equal(element("#page-title").textContent, title);
    assert.match(element("#view-content").innerHTML, expected);
  }
});

test("refreshing records lets staff review demo orders without changing the original order", () => {
  const original = [
    {
      id: "ATH-R-TEST",
      type: "Retail order",
      created: "2026-12-01T10:00:00Z",
      data: {
        name: "Demo customer",
        email: "demo@example.com",
        fulfilment: "Pickup",
        items: [{ name: "Basket", quantity: 2 }],
        subtotal: 560,
      },
    },
  ];
  memory.set("ath-records", JSON.stringify(original));
  location.hash = "#orders";
  windowEvents.get("hashchange")();
  click({ id: "refresh-records" });
  assert.match(element("#view-content").innerHTML, /ATH-R-TEST/);
  click({ dataset: { record: "ATH-R-TEST" } });
  assert.equal(element("#admin-dialog").open, true);
  assert.match(element("#dialog-content").innerHTML, /Basket/);
  element("#admin-dialog").listeners.get("submit")({
    preventDefault() {},
    target: {
      id: "record-form",
      reportValidity: () => true,
      values: { reviewStatus: "Closed" },
    },
  });
  assert.equal(element("#admin-dialog").open, false);
  assert.match(element("#view-content").innerHTML, /Closed/);
  assert.deepEqual(JSON.parse(memory.get("ath-records")), original);
});

test("adding a product with an uploaded photo saves the photo and renders its thumbnail", async () => {
  const imageData = "data:image/jpeg;base64,/9j/AA==";
  globalThis.Image = class {
    naturalWidth = 800;
    naturalHeight = 600;
    set src(value) {
      queueMicrotask(() => this.onload());
    }
  };
  document.createElement = () => ({
    getContext: () => ({ fillRect() {}, drawImage() {} }),
    toDataURL: () => imageData,
  });
  const oldCreate = URL.createObjectURL,
    oldRevoke = URL.revokeObjectURL;
  URL.createObjectURL = () => "blob:demo";
  URL.revokeObjectURL = () => {};
  try {
    location.hash = "#products";
    windowEvents.get("hashchange")();
    click({ id: "add-product" });
    const field = {
      id: "product-photo-file",
      files: [{ name: "photo.png", type: "image/png", size: 100 }],
      setCustomValidity() {},
    };
    await element("#admin-dialog").listeners.get("change")({ target: field });
    assert.equal(element("#product-photo-preview").src, imageData);
    assert.equal(element('[type="submit"]').disabled, false);
    element("#admin-dialog").listeners.get("submit")({
      preventDefault() {},
      target: {
        id: "product-form",
        reportValidity: () => true,
        values: {
          name: "Uploaded photo product",
          producer: "Demo maker",
          unit: "piece",
          category: "Home & Craft",
          price: "25",
          stock: "8",
          status: "Draft",
          image: "basket",
        },
      },
    });
    const added = JSON.parse(memory.get("ath-admin-products")).find(
      (p) => p.name === "Uploaded photo product",
    );
    assert.equal(added.imageUpload, imageData);
  } finally {
    URL.createObjectURL = oldCreate;
    URL.revokeObjectURL = oldRevoke;
  }
});
