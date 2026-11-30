import { showModal, closeModal, content } from "../core/modal.js";
import { onAction } from "../core/events.js";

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
      <label
        >Password<input
          name="password"
          type="password"
          autocomplete="${create ? "new-password" : "current-password"}"
          ${create ? 'minlength="8"' : ""}
          required
      /></label>
      ${create ? '<label>Confirm password<input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" required /></label>' : ""}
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
