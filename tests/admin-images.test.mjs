import { test } from "node:test";
import assert from "node:assert/strict";
import {
  validatePhotoFile,
  validPhotoData,
  readProductPhoto,
  MAX_PHOTO_BYTES,
} from "../js/admin/images.js";
import { seedProducts, saveProduct, loadProducts } from "../js/admin/store.js";
import { productPhoto, productRows } from "../js/admin/products.js";
const photo = "data:image/jpeg;base64,/9j/AA==";
test("photo selection rejects unsupported, empty and oversized files", () => {
  for (const file of [
    { type: "image/svg+xml", size: 100 },
    { type: "text/html", size: 100 },
    { type: "image/png", size: 0 },
    { type: "image/jpeg", size: MAX_PHOTO_BYTES + 1 },
  ])
    assert.throws(() => validatePhotoFile(file));
  validatePhotoFile({ type: "image/webp", size: 1024 });
  assert.equal(validPhotoData("javascript:alert(1)"), false);
  assert.equal(validPhotoData("data:image/svg+xml;base64,AAAA"), false);
});
test("uploaded photo persists on reload and is used for thumbnails", () => {
  const memory = new Map();
  globalThis.localStorage = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
  };
  const seed = seedProducts();
  const list = saveProduct(seed, { ...seed[0], imageUpload: photo }, 1);
  assert.equal(loadProducts()[0].imageUpload, photo);
  assert.equal(productPhoto(list[0]), photo);
  assert.match(productRows([list[0]]), /src="data:image\/jpeg;base64/);
  const removed = saveProduct(list, { ...list[0], imageUpload: "" }, 1);
  assert.equal(productPhoto(removed[0]), "assets/cocoa.jpg");
  assert.throws(() =>
    saveProduct(
      seed,
      { ...seed[0], imageUpload: "https://untrusted.example/image" },
      1,
    ),
  );
});
test("photo processing resizes large images and releases temporary URLs even on decode errors", async () => {
  const old = {
    Image: globalThis.Image,
    document: globalThis.document,
    create: URL.createObjectURL,
    revoke: URL.revokeObjectURL,
  };
  const canvas = {
    getContext: () => ({ fillRect() {}, drawImage() {} }),
    toDataURL: () => photo,
  };
  let released = 0;
  URL.createObjectURL = () => "blob:test";
  URL.revokeObjectURL = () => released++;
  globalThis.document = { createElement: () => canvas };
  globalThis.Image = class {
    naturalWidth = 2400;
    naturalHeight = 1200;
    set src(value) {
      queueMicrotask(() => this.onload());
    }
  };
  try {
    assert.equal(
      await readProductPhoto({ type: "image/png", size: 100 }),
      photo,
    );
    assert.equal(canvas.width, 1200);
    assert.equal(canvas.height, 600);
    assert.equal(released, 1);
    globalThis.Image = class {
      set src(value) {
        queueMicrotask(() => this.onerror());
      }
    };
    await assert.rejects(
      () => readProductPhoto({ type: "image/png", size: 100 }),
      /could not be opened/,
    );
    assert.equal(released, 2);
  } finally {
    globalThis.Image = old.Image;
    globalThis.document = old.document;
    URL.createObjectURL = old.create;
    URL.revokeObjectURL = old.revoke;
  }
});
