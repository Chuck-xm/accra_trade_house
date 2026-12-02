import { outOfStock } from "../core/availability.js";
import { productImage } from "../core/catalogue-source.js";
import { icon } from "../core/icons.js";
import { state } from "../core/state.js";
import { money, escapeHTML as e } from "../core/utils.js";
import { productUrl } from "../features/product-details.js";

export function productCard(p) {
  return /* HTML */ `<article class="product-card">
    <div class="product-image">
      <a href="${productUrl(p.id)}" aria-label="View ${e(p.name)}">
        <img src="${e(productImage(p))}" alt="${e(p.name)}" loading="lazy" /></a
      ><button
        class="save-product ${state.saved.includes(p.id) ? "saved" : ""}"
        data-save="${p.id}"
        aria-label="${state.saved.includes(p.id) ? "Unsave" : "Save"} ${e(p.name)}"
        aria-pressed="${state.saved.includes(p.id)}"
      >
        ${icon("heart")}
      </button>
    </div>
    <div class="product-category-row">
      <div class="product-category">${e(p.category)}</div>
      ${outOfStock(p) ? '<span class="product-stock-label">Out of stock</span>' : ""}
    </div>
    <a class="product-name" href="${productUrl(p.id)}"> ${e(p.name)} </a>
    <div class="producer-name">${e(p.producer)}</div>
    <div class="product-price-row">
      <span class="product-price"
        >${money(p.price)} <small>/ ${e(p.unit)}</small></span
      ><button
        class="card-cart-button"
        data-add-cart="${p.id}"
        aria-label="${outOfStock(p) ? "Out of stock:" : "Add to cart:"} ${e(p.name)}"
        ${outOfStock(p) ? "disabled" : ""}
        title="${outOfStock(p) ? "Out of stock" : "Add to cart"}"
        type="button"
      >
        ${icon("bag")}
      </button>
    </div>
  </article>`;
}
