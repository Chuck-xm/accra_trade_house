import { categories } from "../data/catalogue.js";
import { escapeHTML as e, money, photo } from "../core/utils.js";
import { icon } from "../core/icons.js";
import { validPhotoData } from "./images.js";
import {
  statuses,
  productStatusLabels,
  images,
  queryProducts,
  paginate,
} from "./store.js";

export const options = (values, selected = "", labels = {}) =>
  values
    .map(
      (value) =>
        `<option value="${e(value)}" ${selected === value ? "selected" : ""}>${e(labels[value] ?? value)}</option>`,
    )
    .join("");
export const productPhoto = (p) =>
  validPhotoData(p.imageUpload) ? p.imageUpload : photo(p.image);

export function stockLabel(p) {
  return p.stock === 0
    ? '<span class="stock-alert">Out of stock</span>'
    : `${p.stock} <span class="stock-note">${p.stock <= 10 ? "Low stock" : "units"}</span>`;
}
export function productRows(rows) {
  return rows
    .map(
      (p) => `<tr>
    <th scope="row"><div class="product-cell"><img src="${e(productPhoto(p))}" alt="" width="44" height="44" /><div><strong>${e(p.name)}</strong><small>${e(p.producer)}</small></div></div></th>
    <td>${e(p.category)}</td><td class="tabular">${stockLabel(p)}</td>
    <td class="tabular price">${money(p.price)}<small>/ ${e(p.unit)}</small></td>
    <td><span class="status status-${p.status.toLowerCase()}"><i></i>${e(productStatusLabels[p.status])}</span></td>
    <td><button class="row-edit" data-edit="${p.id}" aria-label="Edit ${e(p.name)}">Edit <span aria-hidden="true">↗</span></button></td>
  </tr>`,
    )
    .join("");
}
export function renderProducts(list, filters) {
  return `<div class="panel">
    <div class="panel-heading"><div><h2>Product catalogue</h2><p>Manage your listings, prices and sample stock.</p></div><span class="count-tag">${list.length} products</span></div>
    <div class="table-toolbar">
      <label class="table-search">${icon("search")}<span class="sr-only">Search products or producers</span><input id="product-search" type="search" placeholder="Search products or producers…" value="${e(filters.query)}" /></label>
      <div class="filter-controls">
        <label><span class="sr-only">Filter by status</span><select id="status-filter"><option value="">All statuses</option>${options(statuses, filters.status, productStatusLabels)}</select></label>
        <label><span class="sr-only">Filter by category</span><select id="category-filter"><option value="">All categories</option>${options(
          categories.map((c) => c.name),
          filters.category,
        )}</select></label>
        <label><span class="sr-only">Filter by stock</span><select id="stock-filter"><option value="">All stock</option><option value="low" ${filters.stock === "low" ? "selected" : ""}>Low stock (1–10)</option><option value="out" ${filters.stock === "out" ? "selected" : ""}>Out of stock</option></select></label>
      </div>
    </div>
    <div class="table-meta"><span id="result-count" role="status"></span><div><label for="product-sort">Sort by</label> <select id="product-sort">${[
      ["name", "Product name"],
      ["newest", "Date added: newest first"],
      ["oldest", "Date added: oldest first"],
      ["price", "Price: low to high"],
      ["stock", "Stock: low to high"],
    ]
      .map(
        ([value, label]) =>
          `<option value="${value}" ${filters.sort === value ? "selected" : ""}>${label}</option>`,
      )
      .join(
        "",
      )}</select><button id="reset-filters" class="text-button">Clear filters</button></div></div>
    <div class="table-scroll" tabindex="0" role="region" aria-label="Product catalogue table"><table><caption class="sr-only">Sample product listings and stock</caption><thead><tr><th scope="col">Product name</th><th scope="col">Category</th><th scope="col">Stock</th><th scope="col">Price</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead><tbody id="product-rows"></tbody></table></div>
    <div id="product-empty" class="empty-state" hidden><span data-icon="search"></span><h3>No products found</h3><p>Try a different search or clear the filters.</p></div>
    <div class="pagination"><span id="page-description-text"></span><nav id="product-pagination" aria-label="Product pages"></nav></div>
  </div>`;
}
export function updateProductRows(list, filters) {
  const filtered = queryProducts(list, filters);
  const result = paginate(filtered, filters.page, filters.size);
  filters.page = result.page;
  document.querySelector("#product-rows").innerHTML = productRows(result.rows);
  document.querySelector("#product-empty").hidden = result.total > 0;
  document.querySelector("#result-count").textContent =
    `${result.total} matching product${result.total === 1 ? "" : "s"}`;
  document.querySelector("#page-description-text").textContent = result.total
    ? `Showing ${(result.page - 1) * filters.size + 1}–${Math.min(result.page * filters.size, result.total)} of ${result.total}`
    : "Showing 0 products";
  document.querySelector("#product-pagination").innerHTML =
    `<button data-page="${result.page - 1}" ${result.page === 1 ? "disabled" : ""}>← Previous</button><span>Page ${result.page} of ${result.pages}</span><button data-page="${result.page + 1}" ${result.page === result.pages ? "disabled" : ""}>Next →</button>`;
}
export function productForm(p = {}) {
  return `<form id="product-form" class="admin-form">
    <p class="dialog-description">${p.id ? "Update this product in the local admin catalogue." : "Add a product to the local admin catalogue."} Products marked For sale appear on the local marketplace after a refresh in this browser.</p>
    <label>Product name<input name="name" value="${e(p.name ?? "")}" maxlength="160" required /></label>
    <label>Product description<textarea name="description" rows="4" maxlength="5000" placeholder="Describe the product, its materials or ingredients, and what makes it special.">${e(p.description ?? "")}</textarea></label>
    <label>Producer<input name="producer" value="${e(p.producer ?? "")}" maxlength="160" required /></label>
    <label>Category<select name="category" required>${options(
      categories.map((c) => c.name),
      p.category ?? categories[0].name,
    )}</select></label>
    <div class="form-columns"><label>Retail price (GH₵)<input name="price" type="number" min="0" max="10000000" step="0.01" value="${p.price ?? ""}" required /></label><label>Selling unit<input name="unit" placeholder="e.g. 80g bar" maxlength="80" value="${e(p.unit ?? "")}" required /></label></div>
    <div class="form-columns"><label>Sample stock<input name="stock" type="number" min="0" max="10000000" step="1" value="${p.stock ?? 0}" required /></label><label>Sale status<select name="status" aria-describedby="sale-status-help">${options(statuses, p.status ?? "Draft", productStatusLabels)}</select></label></div>
    <p id="sale-status-help" class="photo-help"><strong>For sale:</strong> shown in the shop. <strong>Not for sale:</strong> hidden while you prepare or pause a listing. <strong>Discontinued:</strong> no longer offered; kept for your records. Stock quantities are managed separately.</p>
    <div class="product-photo-upload">
      <img id="product-photo-preview" src="${e(productPhoto({ image: p.image ?? images[0], imageUpload: p.imageUpload }))}" alt="Product photo preview" width="100" height="100" />
      <div><label for="product-photo-file">Product photo</label>
        <input id="product-photo-file" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="photo-help photo-feedback" />
        <p id="photo-help" class="photo-help">JPG, PNG or WebP, up to 5 MB. Photos are resized and saved in this browser.</p>
        <p id="photo-feedback" role="status" class="photo-help"></p>
        <button type="button" id="remove-product-photo" class="text-button" ${p.imageUpload ? "" : "hidden"}>Remove uploaded photo</button>
      </div>
    </div>
    <label>Fallback reference image<select name="image">${options(images, p.image ?? images[0])}</select></label>
    <p id="form-error" class="form-error" role="alert"></p>
    <div class="dialog-actions"><button type="button" data-close>Cancel</button><button class="primary-button" type="submit">${p.id ? "Save changes" : "Add product"}</button></div>
  </form>`;
}
