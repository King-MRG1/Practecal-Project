const shapes = {
  dashboard: [["rect", { x: 3, y: 3, width: 8, height: 8 }], ["rect", { x: 13, y: 3, width: 8, height: 5 }], ["rect", { x: 13, y: 10, width: 8, height: 11 }], ["rect", { x: 3, y: 13, width: 8, height: 8 }]],
  orders: [["rect", { x: 4, y: 3, width: 16, height: 18 }], ["path", { d: "M8 7h8M8 11h8M8 15h5" }]],
  people: [["path", { d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM20 8v6M23 11h-6" }]],
  store: [["path", { d: "M3 9 5 3h14l2 6M4 9v12h16V9M4 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9 21v-7h6v7" }]],
  truck: [["path", { d: "M3 5h11v12H3zM14 9h4l3 4v4h-7zM7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" }]],
  city: [["path", { d: "M3 21V8l9-5 9 5v13M7 21v-5h10v5M7 10h2M15 10h2M7 13h2M15 13h2" }]],
  map: [["path", { d: "m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15" }]],
  settings: [["circle", { cx: 12, cy: 12, r: 3 }], ["path", { d: "M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.6 2.8-.2-.1a1.7 1.7 0 0 0-1.8.2l-.2.1h-3.2l-.1-.2a1.7 1.7 0 0 0-1.5-1l-.2-.1-1.6-2.8.1-.2a1.7 1.7 0 0 0-.5-1.7l-.1-.2v-3.2l.2-.1a1.7 1.7 0 0 0 1-1.5l.1-.2 2.8-1.6.2.1a1.7 1.7 0 0 0 1.7-.5l.2-.1h3.2l.1.2a1.7 1.7 0 0 0 1.5 1l.2.1 1.6 2.8-.1.2a1.7 1.7 0 0 0 .5 1.7l.1.2v3.2l-.2.1" }]],
  finance: [["path", { d: "M3 3v18h18M7 14l4-4 4 3 6-7M17 6h4v4" }]],
  permissions: [["path", { d: "M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11zM9 12l2 2 4-4" }]],
  search: [["circle", { cx: 10.5, cy: 10.5, r: 6.5 }], ["path", { d: "m16 16 5 5" }]],
  bell: [["path", { d: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" }]],
  menu: [["path", { d: "M3 6h18M3 12h18M3 18h18" }]],
};

export function icon(name, label = "") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", label ? "false" : "true");
  if (label) svg.setAttribute("aria-label", label);
  for (const [tag, attributes] of shapes[name] || shapes.dashboard) {
    const shape = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attributes)) shape.setAttribute(key, String(value));
    svg.append(shape);
  }
  return svg;
}
