import { initIcons, icon } from "../core/icons.js";
import { escapeHTML as e } from "../core/utils.js";
import {
  loadProducts,
  saveProduct,
  queryProducts,
  loadRecords,
  recordStatus,
  saveRecordStatus,
  productCSV,
} from "./store.js";
import {
  renderProducts,
  updateProductRows,
  productForm,
  productRows,
  productPhoto,
} from "./products.js";
import { renderRecords, recordDetails } from "./records.js";
import { readProductPhoto } from "./images.js";

let products = loadProducts();
let records = loadRecords();
let view;
let editingId = null;
let reviewingId = null;
let focusBeforeDialog;
let toastTimer;
let pendingPhoto = "";
let photoVersion = 0;
let photoLoading = false;
const filters = {
  query: "",
  category: "",
  status: "",
  stock: "",
  sort: "name",
  page: 1,
  size: 8,
};
const content = document.querySelector("#view-content");
const dialog = document.querySelector("#admin-dialog");
const titles = {
  products: "Products",
  overview: "Overview",
  orders: "Retail orders",
  enquiries: "Enquiries",
};
const descriptions = {
  products: "A home for every product. Keep your catalogue in order.",
  overview: "A clear view of your catalogue and the work waiting for you.",
  orders: "Review retail purchases from your prototype marketplace.",
  enquiries: "Keep trade conversations and requests moving.",
};
function toast(message) {
  const el = document.querySelector("#admin-toast");
  clearTimeout(toastTimer);
  el.textContent = message;
  el.hidden = false;
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 5000);
}
function openDialog(title, html) {
  focusBeforeDialog = document.activeElement;
  document.querySelector("#admin-dialog-title").textContent = title;
  document.querySelector("#dialog-content").innerHTML = html;
  dialog.showModal();
}
function summaries() {
  const metrics =
    view === "products"
      ? [
          ["Total products", products.length, "In your admin catalogue", "box"],
          [
            "For sale",
            products.filter((p) => p.status === "Published").length,
            "Shown in the marketplace",
            "badge",
          ],
          [
            "Low stock",
            products.filter((p) => p.stock > 0 && p.stock <= 10).length,
            "10 units or fewer · sample",
            "bag",
          ],
          [
            "Out of stock",
            products.filter((p) => p.stock === 0).length,
            "Review replenishment · sample",
            "pin",
          ],
        ]
      : [
          [
            "Catalogue products",
            products.length,
            "Locally managed listings",
            "box",
          ],
          [
            "Retail orders",
            records.filter((r) => r.type === "Retail order").length,
            "Demo orders · no payments",
            "bag",
          ],
          [
            "Enquiries",
            records.filter((r) => r.type !== "Retail order").length,
            "Trade and visit requests",
            "people",
          ],
          [
            "Awaiting review",
            records.filter((r) => recordStatus(r.id) === "New").length,
            "New orders and requests",
            "calendar",
          ],
        ];
  document.querySelector("#summary").hidden = ![
    "products",
    "overview",
  ].includes(view);
  document.querySelector("#summary").innerHTML = metrics
    .map(
      ([label, value, hint, glyph]) =>
        `<article class="summary-card"><div><span>${label}</span><span class="metric-icon">${icon(glyph)}</span></div><strong>${value}</strong><p>${hint}</p></article>`,
    )
    .join("");
  document.querySelector("#product-count").textContent = products.length;
}
function overview() {
  const attention = products
    .filter((p) => p.stock <= 10)
    .sort((a, b) => a.stock - b.stock)
    .slice(0, 5);
  return `<div class="overview-grid"><section class="panel"><div class="panel-heading"><div><h2>Stock to keep an eye on</h2><p>Sample quantities for preview. Low stock means 10 units or fewer.</p></div><a class="text-button" href="#products">All products ↗</a></div>${attention.length ? `<div class="table-scroll" tabindex="0" role="region" aria-label="Low stock products"><table><caption class="sr-only">Products needing stock attention</caption><thead><tr><th scope="col">Product</th><th scope="col">Category</th><th scope="col">Stock</th><th scope="col">Price</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead><tbody>${productRows(attention)}</tbody></table></div>` : '<div class="empty-state"><h3>No stock alerts</h3><p>All sample quantities are above the low-stock threshold.</p></div>'}</section>
  </div>`;
}
function render() {
  view = Object.hasOwn(titles, location.hash.slice(1))
    ? location.hash.slice(1)
    : "products";
  document.title = `${titles[view]} · ATH Administration`;
  document.querySelector("#page-title").textContent = titles[view];
  document.querySelector("#breadcrumb").textContent = titles[view];
  document.querySelector("#page-description").textContent = descriptions[view];
  document.querySelectorAll("[data-view]").forEach((a) => {
    if (a.dataset.view === view) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  document.querySelector("#page-actions").innerHTML =
    view === "products"
      ? '<button id="export-products" class="secondary-button">↓ Export CSV</button><button id="add-product" class="primary-button"><span aria-hidden="true">＋</span> Add product</button>'
      : '<button id="refresh-records" class="secondary-button">↻ Refresh records</button>';
  summaries();
  content.innerHTML =
    view === "products"
      ? renderProducts(products, filters)
      : view === "overview"
        ? overview()
        : renderRecords(records, view === "orders");
  if (view === "products") updateProductRows(products, filters);
  initIcons();
}
window.addEventListener("hashchange", render);
window.addEventListener("storage", (event) => {
  if (["ath-records", "ath-admin-record-status"].includes(event.key)) {
    records = loadRecords();
    if (!dialog.open) render();
  }
});
document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.id === "dialog-close" || button.hasAttribute("data-close")) {
    dialog.close();
    return;
  }
  if (button.id === "add-product" || button.dataset.edit) {
    editingId = button.dataset.edit ? Number(button.dataset.edit) : null;
    const product = products.find((p) => p.id === editingId);
    if (editingId !== null && !product) return;
    pendingPhoto = product?.imageUpload ?? "";
    photoVersion++;
    photoLoading = false;
    openDialog(
      editingId === null ? "Add product" : "Edit product",
      productForm(product),
    );
  }
  if (button.id === "remove-product-photo") {
    photoVersion++;
    pendingPhoto = "";
    photoLoading = false;
    const file = document.querySelector("#product-photo-file");
    file.value = "";
    file.setCustomValidity("");
    document.querySelector("#photo-feedback").textContent =
      "Uploaded photo removed. The reference image will be used.";
    document.querySelector("#product-photo-preview").src = productPhoto({
      image: dialog.querySelector('[name="image"]').value,
    });
    button.hidden = true;
    dialog.querySelector('[type="submit"]').disabled = false;
  }
  if (button.hasAttribute("data-page")) {
    filters.page = Number(button.dataset.page);
    updateProductRows(products, filters);
  }
  if (button.id === "reset-filters") {
    Object.assign(filters, {
      query: "",
      category: "",
      status: "",
      stock: "",
      sort: "name",
      page: 1,
    });
    render();
  }
  if (button.id === "refresh-records") {
    records = loadRecords();
    render();
    toast("Local records refreshed.");
  }
  if (button.dataset.record) {
    const record = records.find((r) => r.id === button.dataset.record);
    if (!record) return;
    reviewingId = record.id;
    openDialog(
      record.type === "Retail order" ? "Review retail order" : "Review enquiry",
      recordDetails(record),
    );
  }
  if (button.id === "export-products") {
    const blob = new Blob(
      ["\uFEFF", productCSV(queryProducts(products, filters))],
      { type: "text/csv;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ath-admin-products.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Filtered catalogue exported as CSV.");
  }
});
content.addEventListener("input", (event) => {
  if (event.target.id === "product-search") {
    filters.query = event.target.value;
    filters.page = 1;
    updateProductRows(products, filters);
  }
  if (event.target.id === "record-search") {
    const query = event.target.value,
      position = event.target.selectionStart;
    content.innerHTML = renderRecords(records, view === "orders", query);
    const search = content.querySelector("#record-search");
    search.focus();
    try {
      search.setSelectionRange(position, position);
    } catch {
      /* Search input selection support varies. */
    }
  }
});
content.addEventListener("change", (event) => {
  const key = {
    "category-filter": "category",
    "status-filter": "status",
    "stock-filter": "stock",
    "product-sort": "sort",
  }[event.target.id];
  if (key) {
    filters[key] = event.target.value;
    filters.page = 1;
    updateProductRows(products, filters);
  }
});
dialog.addEventListener("close", () => {
  photoVersion++;
  photoLoading = false;
  if (focusBeforeDialog?.isConnected) focusBeforeDialog.focus();
  else document.querySelector("#add-product, #page-title").focus();
});
dialog.addEventListener("change", async (event) => {
  const field = event.target;
  if (field.name === "image" && !pendingPhoto)
    document.querySelector("#product-photo-preview").src = productPhoto({
      image: field.value,
    });
  if (field.id !== "product-photo-file") return;
  const file = field.files?.[0];
  if (!file) return;
  const version = ++photoVersion;
  const submit = dialog.querySelector('[type="submit"]');
  const feedback = document.querySelector("#photo-feedback");
  photoLoading = true;
  submit.disabled = true;
  field.setCustomValidity("");
  feedback.textContent = "Preparing photo…";
  document.querySelector("#remove-product-photo").hidden = false;
  try {
    const image = await readProductPhoto(file);
    if (version !== photoVersion) return;
    pendingPhoto = image;
    document.querySelector("#product-photo-preview").src = image;
    feedback.textContent = `${file.name} — ready to save.`;
  } catch (error) {
    if (version !== photoVersion) return;
    field.setCustomValidity(error.message);
    feedback.textContent = error.message;
  } finally {
    if (version === photoVersion) {
      photoLoading = false;
      submit.disabled = false;
    }
  }
});
dialog.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target;
  if (form.id === "product-form" && photoLoading) return;
  if (!form.reportValidity()) return;
  try {
    const data = Object.fromEntries(new FormData(form));
    if (form.id === "product-form") data.imageUpload = pendingPhoto;
    if (form.id === "product-form")
      products = saveProduct(products, data, editingId);
    else if (form.id === "record-form")
      saveRecordStatus(reviewingId, data.reviewStatus);
    else return;
    dialog.close();
    render();
    toast("Changes saved in this browser.");
  } catch (error) {
    document.querySelector("#form-error").textContent = error.message;
  }
});
render();
