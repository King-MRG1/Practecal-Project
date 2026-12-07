import { element } from "./dom.js";

export function createModal(title, formContents, onSubmit, submitLabel = "Save") {
  const dialog = element("dialog", { className: "dialog" });
  const form = element("form", { method: "dialog", className: "dialog-form" });
  const head = element("div", { className: "dialog-head" }, [
    element("h2", { text: title }),
    element("button", { type: "button", className: "dialog-close", text: "×", "aria-label": "Close" }),
  ]);
  const body = element("div", { className: "dialog-body" }, [formContents]);
  const foot = element("div", { className: "dialog-foot" }, [
    element("button", { type: "button", className: "panalBtn action-white", text: "Cancel" }),
    element("button", { type: "submit", className: "panalBtn action-orange", text: submitLabel }),
  ]);
  head.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
  foot.querySelector("button[type=button]").addEventListener("click", () => dialog.close());
  form.append(head, body, foot);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    try {
      await onSubmit(data, form);
      dialog.close();
    } catch (error) {
      const errorText = error instanceof Error ? error.message : "Could not save this item.";
      let message = form.querySelector(".form-error");
      if (!message) {
        message = element("p", { className: "form-error full-width", role: "alert" });
        form.querySelector(".dialog-body").append(message);
      }
      message.textContent = errorText;
    }
  });
  dialog.append(form);
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  dialog.showModal();
  return dialog;
}
