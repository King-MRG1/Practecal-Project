import { element } from "./dom.js";

export function createTabs(labels, onChange, selected = 0) {
  const root = element("div", { className: "tabs", role: "tablist" });
  labels.forEach((label, index) => {
    const tab = element("button", {
      type: "button",
      className: "tab-button",
      role: "tab",
      "aria-selected": index === selected,
      text: label,
      onClick: () => {
        root.querySelectorAll('[role="tab"]').forEach((item, tabIndex) => {
          item.setAttribute("aria-selected", String(tabIndex === index));
        });
        onChange(index);
      },
    });
    root.append(tab);
  });
  return root;
}
