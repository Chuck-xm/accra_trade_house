import { test } from "node:test";
import assert from "node:assert/strict";

const listeners = new Map();
const clicks = [];
const content = {
  innerHTML: "",
  addEventListener(type, callback) {
    listeners.set(type, callback);
  },
};
const modal = {
  open: false,
  showModal() {
    this.open = true;
  },
  close() {
    this.open = false;
  },
};
globalThis.document = {
  querySelector: (selector) => (selector === "#modal" ? modal : content),
  addEventListener(type, callback) {
    if (type === "click") clicks.push(callback);
  },
};
globalThis.localStorage = {
  setItem() {
    assert.fail("Account credentials must never be stored");
  },
};
globalThis.fetch = () =>
  assert.fail("Account preview must not send credentials");
const { initAccountAccess } = await import("../js/features/account-access.js");
initAccountAccess();

function click(mode) {
  const button = { dataset: { auth: mode } };
  for (const callback of clicks)
    callback({
      target: {
        closest: (selector) => (selector === "[data-auth]" ? button : null),
      },
    });
}
function form(mode, matching = true) {
  const password = { value: "sample-secret" };
  const confirmation = {
    value: matching ? password.value : "different-secret",
    error: "",
    setCustomValidity(message) {
      this.error = message;
    },
  };
  return {
    dataset: { authForm: mode },
    confirmation,
    resetCount: 0,
    querySelector: (selector) =>
      selector === '[name="password"]' ? password : confirmation,
    reportValidity: () => !confirmation.error,
    reset() {
      this.resetCount++;
      password.value = "";
      confirmation.value = "";
    },
  };
}
function submit(candidate) {
  listeners.get("submit")({
    target: { closest: () => candidate },
    preventDefault() {},
  });
}

test("account buttons and form switches open the appropriate preview", () => {
  click("create");
  assert.equal(modal.open, true);
  assert.match(content.innerHTML, /name="confirmPassword"/);
  assert.match(content.innerHTML, /data-auth="signin"/);
  click("signin");
  assert.doesNotMatch(content.innerHTML, /name="confirmPassword"/);
  assert.match(content.innerHTML, /autocomplete="current-password"/);
  assert.match(content.innerHTML, /data-auth="create"/);
});

test("mismatched passwords block account preview submission until corrected", () => {
  click("create");
  const candidate = form("create", false);
  submit(candidate);
  assert.equal(candidate.confirmation.error, "Passwords must match.");
  assert.equal(candidate.resetCount, 0);
  assert.match(content.innerHTML, /name="confirmPassword"/);
  listeners.get("input")({ target: { closest: () => candidate } });
  assert.equal(candidate.confirmation.error, "");
  candidate.confirmation.value = "sample-secret";
  submit(candidate);
  assert.equal(candidate.resetCount, 1);
  assert.match(content.innerHTML, /No account has been/);
  assert.doesNotMatch(content.innerHTML, /sample-secret|different-secret/);
});

test("sign in clears sample credentials and explains that authentication is pending", () => {
  click("signin");
  const candidate = form("signin");
  submit(candidate);
  assert.equal(candidate.resetCount, 1);
  assert.match(content.innerHTML, /you have not been signed in/);
  assert.doesNotMatch(content.innerHTML, /sample-secret/);
  for (const callback of clicks)
    callback({
      target: {
        closest: (selector) => (selector === "[data-auth-close]" ? {} : null),
      },
    });
  assert.equal(modal.open, false);
});

test("password visibility toggles independently without changing credentials", () => {
  const fields = new Map([
    [
      "auth-password",
      { type: "password", name: "password", value: "sample-secret" },
    ],
    [
      "auth-confirmPassword",
      { type: "password", name: "confirmPassword", value: "sample-secret" },
    ],
  ]);
  document.getElementById = (id) => fields.get(id);
  function toggle(id) {
    const attributes = { "aria-controls": id };
    const image = {};
    const button = {
      getAttribute: (name) => attributes[name],
      setAttribute: (name, value) => {
        attributes[name] = value;
      },
      querySelector: () => image,
    };
    const click = () => {
      for (const callback of clicks)
        callback({
          target: {
            closest: (selector) =>
              selector === "[data-password-toggle]" ? button : null,
          },
        });
    };
    return { attributes, image, click };
  }
  const password = toggle("auth-password");
  password.click();
  assert.equal(fields.get("auth-password").type, "text");
  assert.equal(fields.get("auth-confirmPassword").type, "password");
  assert.equal(password.attributes["aria-label"], "Hide password");
  assert.equal(password.attributes["aria-pressed"], "true");
  assert.equal(password.image.src, "assets/hidden%20password.png");
  password.click();
  assert.equal(fields.get("auth-password").type, "password");
  assert.equal(fields.get("auth-password").value, "sample-secret");
  assert.equal(password.image.src, "assets/show%20password.png");
  const confirmation = toggle("auth-confirmPassword");
  confirmation.click();
  assert.equal(fields.get("auth-confirmPassword").type, "text");
  assert.equal(confirmation.attributes["aria-label"], "Hide confirm password");
});
