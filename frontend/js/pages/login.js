import { authApi } from "../api/auth.api.js";
import { element, button } from "../ui/dom.js";

export async function render(root) {
  const form = element("form", { className: "login-card" }, [
    element("div", { className: "nav-logo", text: "AR", "aria-hidden": "true" }),
    element("h1", { text: "Sign in" }),
    element("p", { text: "AL-ARABI Shipment System" }),
  ]);
  const emailLabel = element("label", {}, ["Email", element("input", {
    name: "email",
    type: "email",
    autocomplete: "username",
    required: true,
  })]);
  const passwordLabel = element("label", {}, ["Password", element("input", {
    name: "password",
    type: "password",
    autocomplete: "current-password",
    required: true,
  })]);
  const error = element("p", { className: "form-error login-error", role: "alert", hidden: true });
  const submit = button("Sign in", "panalBtn action-orange", undefined, { type: "submit" });
  form.append(emailLabel, passwordLabel, error, submit);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    submit.disabled = true;
    error.hidden = true;
    try {
      await authApi.login(Object.fromEntries(new FormData(form).entries()));
      window.location.hash = "#/controlPanal";
    } catch (cause) {
      error.textContent = cause instanceof Error ? cause.message : "Sign-in failed.";
      error.hidden = false;
    } finally {
      submit.disabled = false;
    }
  });
  root.replaceChildren(element("section", { className: "login-page" }, [form]));
}

export function destroy() {}
