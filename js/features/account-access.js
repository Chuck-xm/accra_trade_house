import { showModal, closeModal, content } from "../core/modal.js";
import { onAction } from "../core/events.js";

function passwordField(name, label, create) {
  return /* HTML */ ` <div class="auth-password-field">
    <label for="auth-${name}">${label}</label>
    <div class="auth-password-control">
      <input
        id="auth-${name}"
        name="${name}"
        type="password"
        autocomplete="${create ? "new-password" : "current-password"}"
        ${create ? 'minlength="8"' : ""}
        required
      />
      <button
        type="button"
        class="password-toggle"
        data-password-toggle
        aria-controls="auth-${name}"
        aria-label="Show ${label.toLowerCase()}"
        aria-pressed="false"
      >
        <img src="assets/show%20password.png" alt="" width="22" height="22" />
      </button>
    </div>
  </div>`;
}

export function showAccountAccess(mode = "signin") {
  const create = mode === "create";
  showModal(/* HTML */ `
    <div class="modal-eyebrow">ACCRA TRADE HOUSE</div>
    <h2 id="dialog-title" class="modal-title">
      ${create ? "Create an account" : "Sign in"}
    </h2>
    <p class="modal-description">
      ${create ? "Your account will bring your shopping and trade enquiries together." : "Welcome back to Accra Trade House."}
    </p>
    <form
      class="modal-form auth-form"
      data-auth-form="${create ? "create" : "signin"}"
    >
      ${create ? '<label>Full name<input name="name" autocomplete="name" maxlength="200" required /></label>' : ""}
      <label
        >Email address<input
          name="email"
          type="email"
          autocomplete="email"
          maxlength="200"
          placeholder="demo@example.com"
          required
      /></label>
      ${passwordField("password", "Password", create)}
      ${create ? passwordField("confirmPassword", "Confirm password", true) : ""}
      <p class="form-note">
        Prototype preview. Use sample details. Accounts and sign-in are not
        connected yet; these details and passwords are not saved or sent.
      </p>
      <button type="submit" class="button dark">
        ${create ? "Create an account" : "Sign in"}
      </button>
    </form>
    <p class="auth-switch">
      ${create ? "Already have an account?" : "New to Accra Trade House?"}<button
        type="button"
        data-auth="${create ? "signin" : "create"}"
      >
        ${create ? "Sign in" : "Create an account"}
      </button>
    </p>
  `);
}

export function initAccountAccess() {
  onAction("[data-auth]", (button) => showAccountAccess(button.dataset.auth));
  onAction("[data-auth-close]", closeModal);
  onAction("[data-password-toggle]", (button) => {
    const field = document.getElementById(button.getAttribute("aria-controls"));
    const visible = field.type === "password";
    field.type = visible ? "text" : "password";
    button.setAttribute("aria-pressed", String(visible));
    const label =
      field.name === "confirmPassword" ? "confirm password" : "password";
    button.setAttribute("aria-label", `${visible ? "Hide" : "Show"} ${label}`);
    button.querySelector("img").src = visible
      ? "assets/hidden%20password.png"
      : "assets/show%20password.png";
  });
  content.addEventListener("input", (event) => {
    const form = event.target.closest("[data-auth-form]");
    if (form?.dataset.authForm === "create")
      form.querySelector('[name="confirmPassword"]').setCustomValidity("");
  });
  content.addEventListener("submit", (event) => {
    const form = event.target.closest("[data-auth-form]");
    if (!form?.dataset.authForm) return;
    event.preventDefault();
    if (form.dataset.authForm === "create") {
      const confirm = form.querySelector('[name="confirmPassword"]');
      confirm.setCustomValidity(
        form.querySelector('[name="password"]').value === confirm.value
          ? ""
          : "Passwords must match.",
      );
    }
    if (!form.reportValidity()) return;
    form.reset();
    // Authentication is a Django integration point; never store credentials locally.
    showModal(
      /* HTML */ `<div class="modal-eyebrow">ACCOUNT PREVIEW</div>
        <h2 id="dialog-title" class="modal-title">Account access is coming.</h2>
        <p class="modal-description">
          This is a prototype of the account experience. No account has been
          created and you have not been signed in. Your details and password
          have not been saved or sent.
        </p>
        <button type="button" class="button dark" data-auth-close>
          Continue browsing
        </button>`,
    );
  });
}
