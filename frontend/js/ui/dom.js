export function element(tag, attributes = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "className") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key in node && !key.startsWith("aria-") && !key.startsWith("data-")) node[key] = value;
    else node.setAttribute(key, value === true ? "" : String(value));
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child === undefined || child === null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function clear(node) {
  node.replaceChildren();
}

export function pageHeader(title, subtitle, actions = []) {
  return element("header", { className: "page-header" }, [
    element("div", { className: "page-heading" }, [
      element("h1", { text: title }),
      element("p", { text: subtitle }),
    ]),
    element("div", { className: "page-actions" }, actions),
  ]);
}

export function button(label, className = "panalBtn action-orange", onClick, attrs = {}) {
  return element("button", { type: "button", className, text: label, onClick, ...attrs });
}

export function field(labelText, name, type = "text", options = {}) {
  const label = element("label", {}, [labelText]);
  let input;
  if (type === "select") {
    input = element("select", { name, required: options.required || false });
    for (const option of options.options || []) {
      input.append(element("option", { value: option.value, text: option.label }));
    }
  } else if (type === "textarea") {
    input = element("textarea", { name, rows: options.rows || 3, required: options.required || false });
  } else {
    input = element("input", {
      name,
      type,
      placeholder: options.placeholder || "",
      required: options.required || false,
      step: options.step,
      value: options.value,
      readOnly: options.readOnly || false,
      min: options.min,
      max: options.max,
    });
    if (type === "checkbox") input.classList.add("checkbox-input");
  }
  label.append(input);
  if (options.fullWidth) label.classList.add("full-width");
  return label;
}
