export function svgNode(name, attributes = {}) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

export function chartText(svg, x, y, value, attributes = {}) {
  const text = svgNode("text", { x, y, fill: "#64748b", "font-size": 11, ...attributes });
  text.textContent = String(value);
  svg.append(text);
  return text;
}
