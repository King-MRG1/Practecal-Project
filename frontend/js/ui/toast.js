import { element } from "./dom.js";

let region;

export function toast(message, type = "success") {
  if (!region) {
    region = element("div", { className: "toast-region", "aria-live": "polite" });
    document.body.append(region);
  }
  const item = element("div", { className: `toast ${type}`, text: message, role: "status" });
  region.append(item);
  window.setTimeout(() => item.remove(), 3500);
}
