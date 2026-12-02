import { escapeHTML as e, money } from "../core/utils.js";
import { options } from "./products.js";
import { recordStatus, reviewStatuses } from "./store.js";
export const recordDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Africa/Accra",
      }).format(date);
};
export function renderRecords(records, orders, query = "") {
  const all = records.filter((r) => (r.type === "Retail order") === orders);
  const filtered = all.filter((r) =>
    `${r.id} ${r.type} ${r.data.name ?? ""} ${r.data.email ?? ""} ${r.data.product ?? ""}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return `<div class="panel"><div class="panel-heading"><div><h2>${orders ? "Retail orders" : "Trade enquiries & requests"}</h2><p>Demo submissions saved in this browser. Review status does not send messages or fulfil orders.</p></div><span class="count-tag">${all.length} records</span></div>
    <div class="records-search"><label for="record-search">Search by reference, customer or product</label><input id="record-search" type="search" value="${e(query)}" placeholder="Search records…" /></div>
    ${filtered.length ? `<div class="table-scroll" tabindex="0" role="region" aria-label="${orders ? "Orders" : "Enquiries"} table"><table><thead><tr><th scope="col">Reference / customer</th><th scope="col">${orders ? "Fulfilment" : "Request type"}</th><th scope="col">Date</th><th scope="col">Review status</th><th scope="col">Action</th></tr></thead><tbody>${filtered.map((r) => `<tr><th scope="row"><strong>${e(r.id)}</strong><small>${e(r.data.name || r.data.email || "Demo submission")}</small></th><td>${e(orders ? r.data.fulfilment || "Not specified" : r.type)}</td><td>${recordDate(r.created)}</td><td><span class="status status-${recordStatus(r.id) === "Closed" ? "archived" : "published"}">${e(recordStatus(r.id))}</span></td><td><button class="row-edit" data-record="${e(r.id)}">Review <span class="sr-only">${e(r.id)}</span> ↗</button></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty-state"><h3>${query ? "No matching records" : orders ? "No retail orders yet" : "Your enquiry inbox is clear"}</h3><p>${query ? "Try a different search." : "Complete a demo checkout or enquiry on the marketplace, then return here to review it."}</p><a class="secondary-button" href="${orders ? "cart.html" : "index.html"}">Open ${orders ? "retail cart" : "marketplace"} ↗</a></div>`}
    <div class="record-count">${filtered.length} matching record${filtered.length === 1 ? "" : "s"}</div></div>`;
}
export function recordDetails(record) {
  const data = record.data;
  const fields = Object.entries(data).filter(
    ([key, value]) =>
      key !== "items" &&
      ["string", "number"].includes(typeof value) &&
      String(value),
  );
  return `<p class="dialog-description">${e(record.id)} · ${recordDate(record.created)}<br />Local prototype record. No payment, fulfilment or message is sent.</p><dl class="record-details">${fields.map(([key, value]) => `<div><dt>${e(key.replace(/([a-z])([A-Z])/g, "$1 $2"))}</dt><dd>${e(value)}</dd></div>`).join("")}</dl>
  ${
    Array.isArray(data.items)
      ? `<h3>Order items</h3><ul class="order-items">${data.items
          .filter((item) => item && typeof item === "object")
          .map(
            (item) =>
              `<li>${e(item.name)} <span>× ${e(item.quantity)}</span></li>`,
          )
          .join(
            "",
          )}</ul><p>Product subtotal: <strong>${money(Number(data.subtotal) || 0)}</strong></p>`
      : ""
  }
  <form id="record-form" class="admin-form"><label>Internal review status<select name="reviewStatus">${options(reviewStatuses, recordStatus(record.id))}</select></label><p id="form-error" class="form-error" role="alert"></p><div class="dialog-actions"><button type="button" data-close>Close</button><button type="submit" class="primary-button">Save review status</button></div></form>`;
}
