# Accra Trade House prototype

A responsive retail and wholesale marketplace prototype using plain HTML, CSS, and JavaScript. No installation or build step is required.

## Preview

Serve the folder over HTTP because JavaScript uses native ES modules. Run `npm run dev` (no npm install required), or:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Then visit http://127.0.0.1:8000.

Alternatively, open `index.html` with VS Code's Live Server extension using **Go Live**.

## Included flows

- Four supplied SVG hero banners rotate every 7 seconds with an 800ms fade, manual banner selectors, and left/right navigation arrows. Rotation pauses during hero interaction, while the tab is hidden, or while a dialog is open; reduced-motion users start with autoplay paused. The supplied Accra Trade House billboard is shown without cropping.
- Search by product, producer, category, or region; category filtering; price/name sorting; load more products.
- Dedicated product preview pages (`product.html?id=1`), saved products, retail cart actions, wholesale quote requests, and prototype account access forms. Product previews support direct links and refresh, with an explicit recovery screen for missing or invalid product IDs. Enquiry forms remain dialogs.
- Create an account and Sign in buttons open separate preview forms. Password confirmation is validated, but credentials are never saved or sent. The trade desk entry points and initialisation are commented out, with the feature code retained for later.
- Products with zero admin stock display Out of stock on the marketplace and product page; retail purchase controls are disabled. Cart quantities cannot exceed known stock. Add-to-cart and checkout re-read local stock, block unavailable or over-stock items, and retain the cart for correction. These prototype checks do not reserve inventory; Django must validate and reserve stock atomically for real orders.
- Retail cart (`cart.html`) with quantities from one product unit, line totals, a product subtotal, removal controls, and local persistence under `ath-cart`. The prototype accepts 1–99 of each product; wholesale minimums do not apply to retail orders.
- Demo checkout saves a retail order and its item/price snapshot under `ath-records`, then clears the cart. Choose pickup or request delivery arrangements. No payment or live order is sent; delivery charges and applicable fees are not calculated.
- Sourcing briefs, visit requests, and Friday Market stall applications. Become a producer buttons and the application flow registration are commented out; the form module is retained for later.
- Friday Market flyer opens once per tab session, dismissible with ×, Escape, or a backdrop click. Refreshing or navigating within the same tab does not show it again automatically. Navigation and footer buttons reopen it. If session storage is unavailable, it falls back to opening on each page load. The supplied artwork is displayed without cropping, without an additional full-size link.
- Demo newsletter preference. Stall applications and the calendar module still use fixed prototype dates; the flyer is displayed as supplied, pending separate scheduling work.
- Local persistence, validation, empty states, and a control to clear demo data under privacy information.

All products, producer businesses, prices, and profiles are illustrative. Requests remain in this browser under `ath-records`; saved product IDs use `ath-saved`. No orders, requests, emails, subscriptions, payments, authentication, or stock checks are sent to a backend. Use sample contact details during review. Calendar and market dates need staff confirmation.

## Admin dashboard prototype

Open `admin.html` with Go Live, or visit `/admin.html` on the same local server as the marketplace. The dashboard starts on Products, with separate Overview, Retail orders, and Enquiries views.

- Search, category/status/stock filters, sorting by name, price, stock or date added (newest/oldest first), and eight products per page. New products record their creation date, which edits preserve. Earlier records without a timestamp sort before dated additions, using their original ID order rather than invented dates. CSV export uses the filtered results.
- Add or edit a product, price, sample stock, product photo, and sale status. Upload JPG, PNG, or WebP photos up to 5 MB, preview them, or remove/replace them. Photos are resized to at most 1200 px and saved with the local admin record; a reference image remains as fallback. Browser storage is limited; Django will store uploaded media properly. Use For sale to show a product, Not for sale to hide it temporarily, or Discontinued to retain a product no longer offered. Stock is tracked separately.
- Overview shows catalogue totals and sample stock alerts. Initial stock quantities are illustrative, not real inventory.
- Orders and enquiries read `ath-records` from the storefront in the same browser and origin. Use Refresh records after submitting a demo order or enquiry; changes in another tab are also picked up. No fabricated orders or revenue are shown.
- Review submissions and mark them New, In review, or Closed. Review status does not send a message, charge a payment, or fulfil an order.

This is an unprotected local UI preview, not a production staff portal. Product edits are stored under `ath-admin-products`; review statuses use `ath-admin-record-status`. A temporary JavaScript bridge now displays admin products marked For sale on the local marketplace, product pages, saved lists and cart, including uploaded photos and edited prices. Not for sale and Discontinued listings are hidden. Stored status codes remain compatible with the earlier prototype. Refresh customer pages after saving. Admin and customer pages must use the same browser and origin (including hostname and port). If no valid admin catalogue exists, the sample catalogue is used. Django must add staff authentication, role permissions, validated APIs, audit history, and shared inventory before deployment. There is deliberately no link to the admin preview in the customer navigation.

**Temporary Django handover section:** `js/core/catalogue-source.js` is marked `BEGIN TEMPORARY CATALOGUE BRIDGE` / `END TEMPORARY CATALOGUE BRIDGE`. Replace its `products` and `productImage` exports with Django catalogue and media data, then remove the local admin storage dependency. Public consumers import from that module so the replacement has one integration point. Stock and prices still require server-side verification before real orders.

The admin stays modular: `admin.html` for structure, `css/admin.css` for its independent styles, `js/admin/app.js` for page interactions, `store.js` for data and persistence, `products.js` for catalogue views, and `records.js` for order/enquiry views. No new packages are required.

## Files and Django handover

- `index.html`: page structure, navigation, and dialog container.
- `index.js`: homepage entry point that initializes the feature modules.
- `product.html` / `product.js` / `css/product-page.css`: dedicated product page, responsive layout, and shared enquiry/saved-product workflows.
- `js/features/product-page.js`: page rendering and listing details; `product-details.js`: product URL and query resolution.
- `cart.html` / `cart.js` / `css/cart.css`: dedicated retail cart and local demo checkout.
- `js/core/cart.js`: validated cart lines, retail quantities, and totals; `js/features/cart.js`: shared cart actions; `cart-page.js`: cart UI; `retail-orders.js`: local order snapshots.
- `js/features/account-access.js`: account form previews; replace with Django authentication before enabling real accounts.
- `js/components/product-card.js`: shared linked cards for the homepage and related products.
- `index.css`: stylesheet entry point importing component styles.
- `css/tokens.css`: shared brand palette sampled from the official logo. Green drives actions, red provides restrained accents, and gold highlights key content. Darker companion shades provide readable text and buttons; neutral surfaces keep the catalogue clear.
- `js/data/catalogue.js`: sample product and category data.
- `js/core/`: shared state, local storage adapter, modal, toast, icons, formatting, and delegated event helper.
- `js/features/`: catalogue, product details, navigation, saved products, producers, calendar, privacy, and trade desk. Each module owns its event handlers.
- `js/forms/`: individual enquiry, producer, stall, sourcing, contact, newsletter, and information dialogs; shared form fields and submission handler.
- `css/`: base styles plus header, hero, market advert, catalogue, trade/producer sections, footer, and dialogs. Each component includes its own responsive rules.
- `tests/prototype.test.mjs`: module and feature integration regression checks. Run `npm test`.
- `assets/`: downloaded reference photography.

For Django, move page markup into templates and CSS/JS/images into static files. Replace the sample `products` and `categories` arrays with catalogue data, and replace `js/forms/submissions.js` and `js/core/storage.js` with validated server endpoints. Add Django authentication, producer and staff permissions, CSRF protection, approval workflows, and server-managed enquiries before production use. Replace local retail orders with Django order records, revalidate prices and inventory on the server, calculate fulfilment charges, and integrate payments before live purchases. Product records and physical inventory should remain distinct. Keep displayed prices indicative until commercial terms are confirmed.

## Photography references

Images are visual references, not evidence that the displayed items are supplied by the illustrative businesses. Replace them with approved producer photography for launch.

- Chocolate, pineapple, care oil, coffee, backpack, sandals, ceramics, farm, and studio: Unsplash. Original photo IDs are `photo-1511381939415-e44015466834`, `photo-1550258987-190a2d41a8ba`, `photo-1608571423902-eed4a5ad8108`, `photo-1447933601403-0c6688de566e`, `photo-1553062407-98eeb64c6a62`, `photo-1603487742131-4160ec999306`, `photo-1490312278390-ab64016e0aa9`, `photo-1605000797499-95a51c5269ae`, and `photo-1452860606245-08befc0ff44b`.
- Beverage: Unsplash `photo-1544145945-f90425340c7e` (illustrative drink photography).
- Bolga basket: https://theafricanhomegoods.com/products/large-african-ghana-bolga-basket-dye-free-14-16
- Heritage cloth: https://www.etsy.com/listing/4360134597/handwoven-kente-cloth-authentic-ghana
- Additional textile: https://www.etsy.com/listing/1443172680/african-kente-fabric-cloth-handwoven
- Shea butter reference: https://www.bol.com/nl/nl/p/nature-s-blend-shea-butter-puur-ongeraffineerd-200-ml-huid-en-lichaam/9300000019954490/

Fonts are DM Sans and Manrope, with Fraunces for hero headlines, from Google Fonts, with local system fallbacks. Product photos are local assets, so the catalogue does not depend on external image requests.

## Verification

Automated checks pass with `npm test`, covering direct product links, invalid IDs, page saving, retail quantities and totals, cart persistence and validation, retail card buttons without wholesale popups, delivery fields, checkout and failed-save recovery, wholesale enquiries, escaped listing data, hero timing and playback controls, popup session frequency, initialisation, catalogue filtering and sorting, delegated saved-item actions, independent form flows, enquiry persistence, inactive trade-desk navigation, escaped archived trade-desk content, account previews and password confirmation, producer search, and clearing data. Admin checks also cover isolated product persistence, validation and failed saves, 500-product pagination, escaped table content, CSV formula protection, navigation, product editing, and order review without changing original order records. The tests use a small DOM adapter; they do not replace browser layout checks. The local HTTP server returned the homepage successfully.

The project owner viewed the prototype through VS Code Go Live on 24 November 2026. Automated browser interaction and mobile viewport checks have not been completed.
