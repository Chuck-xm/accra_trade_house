import { test } from "node:test";
import assert from "node:assert/strict";

// A small DOM adapter exercises module loading and delegated event integration.
// Browser layout and native constraint validation require a browser check.
const elements = new Map();
const documentListeners = new Map();
const memory = new Map([
  ["ath-saved", "[2]"],
  ["ath-records", "[]"],
]);
function element(key) {
  if (!elements.has(key)) {
    elements.set(key, {
      innerHTML: "",
      textContent: "",
      value: key === "#sort" ? "featured" : "",
      hidden: false,
      open: false,
      attributes: {},
      listeners: new Map(),
      classList: { add() {}, remove() {}, toggle() {} },
      setAttribute(name, value) {
        this.attributes[name] = value;
      },
      addEventListener(type, callback) {
        if (!this.listeners.has(type)) this.listeners.set(type, []);
        this.listeners.get(type).push(callback);
      },
      querySelector(selector) {
        return element(`${key} ${selector}`);
      },
      scrollIntoView() {},
      focus() {},
      showModal() {
        this.open = true;
      },
      close() {
        this.open = false;
      },
      getBoundingClientRect() {
        return { left: 0, right: 1000, top: 0, bottom: 1000 };
      },
    });
  }
  return elements.get(key);
}
globalThis.document = {
  querySelector: (selector) =>
    selector.startsWith("[data-retail-quantity=") ? null : element(selector),
  querySelectorAll: () => [],
  activeElement: { focus() {} },
  addEventListener(type, callback) {
    if (!documentListeners.has(type)) documentListeners.set(type, []);
    documentListeners.get(type).push(callback);
  },
  createElement: () => ({ click() {} }),
};
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
};
const sessionMemory = new Map();
globalThis.sessionStorage = {
  getItem: (key) => sessionMemory.get(key) ?? null,
  setItem: (key, value) => sessionMemory.set(key, value),
};
globalThis.FormData = class {
  constructor(form) {
    return Object.entries(form.values);
  }
};
function click({ dataset = {}, id = "" }) {
  const target = {
    dataset,
    id,
    closest(selector) {
      if (selector.startsWith("#"))
        return selector.split(",").some((part) => part.trim() === `#${id}`)
          ? this
          : null;
      const attribute = selector.match(/^\[data-([a-z-]+)\]$/)?.[1];
      const key = attribute?.replace(/-([a-z])/g, (_, letter) =>
        letter.toUpperCase(),
      );
      return key && key in dataset ? this : null;
    },
  };
  for (const callback of documentListeners.get("click") ?? [])
    callback({ target });
}
function emit(selector, type, event = {}) {
  for (const callback of element(selector).listeners.get(type) ?? [])
    callback(event);
}

await import("../index.js");
const { state } = await import("../js/core/state.js");
const catalogue = await import("../js/features/catalogue.js");
const { tradeDesk } = await import("../js/features/trade-desk.js");

await test("Friday Market advert opens on arrival, closes with ×, and can be reopened", () => {
  assert.equal(element("#modal").open, true);
  assert.equal(element("#modal").className, "market-advert");
  assert.match(element("#modal-content").innerHTML, /Friday Market flyer/);
  assert.match(
    element("#modal-content").innerHTML,
    /assets\/Friday%20Market\.jpg/,
  );
  emit("#modal .modal-close", "click");
  assert.equal(element("#modal").open, false);
  click({ dataset: { modal: "market" } });
  assert.equal(element("#modal").open, true);
  assert.equal(element("#modal").className, "market-advert");
  click({ dataset: { modal: "stall" } });
  assert.equal(element("#modal").className, "");
  assert.match(
    element("#modal-content").innerHTML,
    /data-form="Stall application"/,
  );
  emit("#modal .modal-close", "click");
});

await test("automatic advert stays dismissed in the same session and returns in a new session", async () => {
  const { initMarketAdvert } = await import("../js/features/market-advert.js");
  assert.equal(sessionMemory.get("ath-market-advert-seen"), "true");
  initMarketAdvert();
  assert.equal(element("#modal").open, false);
  sessionMemory.clear();
  initMarketAdvert();
  assert.equal(element("#modal").open, true);
  emit("#modal .modal-close", "click");
});

await test("unavailable session storage does not break the advert", async () => {
  const { initMarketAdvert } = await import("../js/features/market-advert.js");
  const workingStorage = globalThis.sessionStorage;
  globalThis.sessionStorage = {
    getItem() {
      throw new Error("Storage unavailable");
    },
    setItem() {
      throw new Error("Storage unavailable");
    },
  };
  try {
    assert.doesNotThrow(initMarketAdvert);
    assert.equal(element("#modal").open, true);
    emit("#modal .modal-close", "click");
  } finally {
    globalThis.sessionStorage = workingStorage;
  }
});

await test("module entry point renders the catalogue and restores existing saved products", () => {
  assert.equal(
    (element("#product-grid").innerHTML.match(/class="product-card"/g) ?? [])
      .length,
    8,
  );
  assert.deepEqual(state.saved, [2]);
  assert.equal(element("#saved-count").textContent, 1);
});
await test("search, category, sorting, empty results, and load more stay connected", () => {
  catalogue.searchProducts("pineapple");
  assert.equal(catalogue.filteredProducts().length, 1);
  assert.match(element("#product-grid").innerHTML, /Fresh golden pineapple/);
  catalogue.searchProducts("nothing-matches-this");
  assert.match(element("#product-grid").innerHTML, /No discoveries just yet/);
  click({ id: "reset-filters" });
  click({ dataset: { category: "Home & Craft" } });
  assert.equal(catalogue.filteredProducts().length, 2);
  click({ dataset: { filter: "Textiles & Fashion" } });
  element("#search").value = "basket";
  emit("#search", "input", { target: { value: "basket" } });
  assert.equal(state.activeCategory, "All products");
  assert.ok(catalogue.filteredProducts().some((p) => /basket/i.test(p.name)));
  assert.doesNotMatch(element("#product-grid").innerHTML, /No discoveries just yet/);
  click({ dataset: { filter: "Home & Craft" } });
  assert.equal(state.query, "");
  assert.equal(element("#search").value, "");
  assert.equal(catalogue.filteredProducts().length, 2);
  catalogue.resetFilters();
  element("#sort").value = "price-low";
  emit("#sort", "change");
  assert.equal(catalogue.filteredProducts()[0].id, 5);
  emit("#load-more", "click");
  assert.equal(
    (element("#product-grid").innerHTML.match(/class="product-card"/g) ?? [])
      .length,
    12,
  );
});
await test("saved product delegation persists once and refreshes cards and saved list", () => {
  click({ dataset: { save: "1" } });
  assert.deepEqual(JSON.parse(memory.get("ath-saved")), [2, 1]);
  emit("#saved-button", "click");
  assert.match(
    element("#modal-content").innerHTML,
    /Single-origin dark chocolate/,
  );
  click({ dataset: { removeSave: "1" } });
  assert.deepEqual(JSON.parse(memory.get("ath-saved")), [2]);
  assert.doesNotMatch(
    element("#modal-content").innerHTML,
    /Single-origin dark chocolate/,
  );
});
await test("products link to dedicated pages and independent form modules still open", () => {
  catalogue.resetFilters();
  assert.match(
    element("#product-grid").innerHTML,
    /href="product\.html\?id=1"/,
  );
  assert.doesNotMatch(element("#product-grid").innerHTML, /data-product=/);
  click({ dataset: { enquire: "1" } });
  assert.match(
    element("#modal-content").innerHTML,
    /data-form="Product enquiry"/,
  );
  const beforeProducer = element("#modal-content").innerHTML;
  click({ dataset: { modal: "producer" } });
  assert.equal(element("#modal-content").innerHTML, beforeProducer);
  for (const flow of ["stall", "sourcing", "contact", "market", "privacy"]) {
    click({ dataset: { modal: flow } });
    assert.match(element("#modal-content").innerHTML, /id="dialog-title"/);
  }
});
await test("product card cart buttons add one retail unit without opening the wholesale dialog", () => {
  catalogue.resetFilters();
  const html = element("#product-grid").innerHTML;
  assert.match(html, /data-add-cart="1"/);
  assert.doesNotMatch(html, /data-enquire=/);
  emit("#modal .modal-close", "click");
  const previousContent = element("#modal-content").innerHTML;
  click({ dataset: { addCart: "1" } });
  assert.deepEqual(JSON.parse(memory.get("ath-cart")), [
    { productId: 1, quantity: 1 },
  ]);
  assert.equal(element("#cart-count").textContent, 1);
  click({ dataset: { addCart: "1" } });
  assert.equal(state.cart[0].quantity, 2);
  assert.equal(element("#modal").open, false);
  assert.equal(element("#modal-content").innerHTML, previousContent);
});

await test("form submission persists while trade desk navigation remains inactive", () => {
  const form = {
    dataset: { form: "Product enquiry" },
    reportValidity: () => true,
    values: {
      name: "<Demo buyer>",
      email: "demo@example.com",
      product: "Single-origin dark chocolate",
      message: "100 bars",
    },
  };
  emit("#modal-content", "submit", {
    target: { closest: () => form },
    preventDefault() {},
  });
  assert.equal(JSON.parse(memory.get("ath-records")).length, 1);
  assert.match(element("#modal-content").innerHTML, /has not been sent/);
  const confirmation = element("#modal-content").innerHTML;
  click({ id: "success-desk" });
  assert.equal(element("#modal-content").innerHTML, confirmation);
  state.records[0].data.product = "<script>sample</script>";
  tradeDesk();
  assert.doesNotMatch(element("#modal-content").innerHTML, /<script>/);
  assert.match(element("#modal-content").innerHTML, /&lt;script&gt;/);
});
await test("producer search and clearing demo data update shared state across modules", () => {
  click({ dataset: { findProducer: "Adom Harvest Co." } });
  assert.equal(catalogue.filteredProducts().length, 1);
  click({ id: "clear-demo-data" });
  assert.deepEqual(state.saved, []);
  assert.deepEqual(state.records, []);
  assert.deepEqual(JSON.parse(memory.get("ath-records")), []);
  assert.equal(element("#saved-count").textContent, 0);
});

await test("mobile search toggle exposes its state and Escape collapses it", () => {
  emit(".mobile-search-toggle", "click");
  assert.equal(
    element(".mobile-search-toggle").attributes["aria-expanded"],
    "true",
  );
  assert.equal(
    element(".mobile-search-toggle").attributes["aria-label"],
    "Close search",
  );
  for (const callback of documentListeners.get("keydown") ?? [])
    callback({ key: "Escape" });
  assert.equal(
    element(".mobile-search-toggle").attributes["aria-expanded"],
    "false",
  );
  emit(".mobile-search-toggle", "click");
  emit(".mobile-search-toggle", "click");
  assert.equal(
    element(".mobile-search-toggle").attributes["aria-expanded"],
    "false",
  );
});
