import { element } from "./dom.js";

export function pagination(meta, onPage) {
  const root = element("div", { className: "pagination-bar" });
  const count = Number(meta.total || 0);
  const page = Number(meta.page || 1);
  const limit = Number(meta.limit || 5);
  const pages = Math.max(1, Math.ceil(count / limit));
  root.append(element("span", { text: `Showing ${count ? (page - 1) * limit + 1 : 0}–${Math.min(page * limit, count)} of ${count}` }));
  const buttons = element("div", { className: "pagination" });
  const add = (label, target, active = false) => {
    buttons.append(element("button", {
      type: "button",
      className: active ? "active-page" : "",
      text: label,
      disabled: target < 1 || target > pages || target === page,
      onClick: () => onPage(target),
      "aria-label": label === "‹" ? "Previous page" : label === "›" ? "Next page" : `Page ${label}`,
    }));
  };
  add("‹", page - 1);
  for (let number = 1; number <= pages; number += 1) add(String(number), number, number === page);
  add("›", page + 1);
  root.append(buttons);
  return root;
}
