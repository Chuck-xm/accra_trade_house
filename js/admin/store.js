import { products as catalogue, categories } from "../data/catalogue.js";
import { storage } from "../core/storage.js";
import { validPhotoData } from "./images.js";

export const statuses = ["Published", "Draft", "Archived"];
// Keep existing stored codes compatible; use retail labels throughout the UI.
export const productStatusLabels = {
  Published: "For sale",
  Draft: "Not for sale",
  Archived: "Discontinued",
};
export const reviewStatuses = ["New", "In review", "Closed"];
export const images = [...new Set(catalogue.map((p) => p.image))];
const quantities = [42, 8, 30, 15, 0, 26, 7, 18, 35, 0, 12, 6];
export function seedProducts() {
  return catalogue.map((p, i) => ({
    ...p,
    stock: quantities[i] ?? 20,
    status: i === 10 ? "Draft" : "Published",
  }));
}
export function validateProduct(input) {
  const result = {
    name: String(input.name ?? "")
      .trim()
      .slice(0, 160),
    description: String(
      input.description ?? catalogue.find((p) => p.id === input.id)?.description ?? "",
    )
      .trim()
      .slice(0, 5000),
    producer: String(input.producer ?? "")
      .trim()
      .slice(0, 160),
    category: String(input.category ?? ""),
    unit: String(input.unit ?? "")
      .trim()
      .slice(0, 80),
    price: Number(input.price),
    stock: Number(input.stock),
    status: input.status,
    image: input.image,
    imageUpload: input.imageUpload ?? "",
    createdAt:
      typeof input.createdAt === "string" &&
      Number.isFinite(Date.parse(input.createdAt))
        ? new Date(input.createdAt).toISOString()
        : null,
  };
  if (!result.name || !result.producer || !result.unit)
    throw new Error("Enter a product name, producer and selling unit.");
  if (!categories.some((c) => c.name === result.category))
    throw new Error("Choose a valid category.");
  if (
    input.price === "" ||
    !Number.isFinite(result.price) ||
    result.price < 0 ||
    result.price > 1e7
  )
    throw new Error("Enter a price between 0 and 10,000,000.");
  result.price = Math.round(result.price * 100) / 100;
  if (
    input.stock === "" ||
    !Number.isSafeInteger(result.stock) ||
    result.stock < 0 ||
    result.stock > 1e7
  )
    throw new Error("Stock must be a whole number between 0 and 10,000,000.");
  if (!statuses.includes(result.status) || !images.includes(result.image))
    throw new Error("Choose a valid status and product image.");
  if (result.imageUpload !== "" && !validPhotoData(result.imageUpload))
    throw new Error("Choose a valid product photo.");
  return result;
}
export function loadProducts() {
  const saved = storage.get("admin-products", null);
  if (!Array.isArray(saved)) return seedProducts();
  try {
    const ids = new Set();
    return saved.map((p) => {
      if (!Number.isSafeInteger(p.id) || p.id <= 0 || ids.has(p.id))
        throw new Error("Invalid ID");
      ids.add(p.id);
      return { id: p.id, ...validateProduct(p) };
    });
  } catch {
    return seedProducts();
  }
}
export function saveProduct(list, input, id = null) {
  const data = validateProduct(input);
  if (id !== null && !list.some((p) => p.id === id))
    throw new Error("Product no longer exists. Refresh and try again.");
  // Creation time belongs to the record; editing must never reset it.
  data.createdAt =
    id === null
      ? new Date().toISOString()
      : (list.find((p) => p.id === id).createdAt ?? null);
  const next =
    id === null
      ? [...list, { id: Math.max(0, ...list.map((p) => p.id)) + 1, ...data }]
      : list.map((p) => (p.id === id ? { ...p, ...data } : p));
  if (!storage.set("admin-products", next))
    throw new Error(
      "Unable to save in this browser. Check available storage and try again.",
    );
  return next;
}
export function queryProducts(
  list,
  { query = "", category = "", status = "", stock = "", sort = "name" } = {},
) {
  const q = query.trim().toLowerCase();
  return list
    .filter(
      (p) =>
        (!q || `${p.name} ${p.producer} ${p.id}`.toLowerCase().includes(q)) &&
        (!category || p.category === category) &&
        (!status || p.status === status) &&
        (!stock ||
          (stock === "out" ? p.stock === 0 : p.stock > 0 && p.stock <= 10)),
    )
    .sort((a, b) =>
      sort === "newest" || sort === "oldest"
        ? // Legacy products have no recorded date; keep them before dated additions.
          ((Date.parse(a.createdAt) || 0) - (Date.parse(b.createdAt) || 0) ||
            a.id - b.id) * (sort === "newest" ? -1 : 1)
        : sort === "price"
          ? a.price - b.price
          : sort === "stock"
            ? a.stock - b.stock
            : a.name.localeCompare(b.name),
    );
}
export function paginate(list, page = 1, size = 8) {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const current = Math.max(1, Math.min(pages, page));
  return {
    rows: list.slice((current - 1) * size, current * size),
    page: current,
    pages,
    total: list.length,
  };
}
export function loadRecords() {
  const records = storage.get("records", []);
  return (Array.isArray(records) ? records : [])
    .filter(
      (r) =>
        r &&
        typeof r.id === "string" &&
        typeof r.type === "string" &&
        r.data &&
        typeof r.data === "object" &&
        !Array.isArray(r.data),
    )
    .sort((a, b) => String(b.created).localeCompare(String(a.created)));
}
export function recordStatus(id) {
  const map = storage.get("admin-record-status", {});
  return reviewStatuses.includes(map?.[id]) ? map[id] : "New";
}
export function saveRecordStatus(id, status) {
  if (!reviewStatuses.includes(status))
    throw new Error("Choose a valid review status.");
  const saved = storage.get("admin-record-status", {});
  const map =
    saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  if (!storage.set("admin-record-status", { ...map, [id]: status }))
    throw new Error("Unable to save review status in this browser.");
}
export function productCSV(list) {
  const cell = (value) => {
    let text = String(value ?? "");
    if (/^[\s]*[=+@-]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return [
    [
      "ID",
      "Product",
      "Producer",
      "Category",
      "Stock",
      "Price (GHS)",
      "Unit",
      "Status",
    ],
    ...list.map((p) => [
      p.id,
      p.name,
      p.producer,
      p.category,
      p.stock,
      p.price,
      p.unit,
      productStatusLabels[p.status],
    ]),
  ]
    .map((row) => row.map(cell).join(","))
    .join("\r\n");
}
