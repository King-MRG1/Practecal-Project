import { svgNode, chartText } from "./svg.js";

export function lineChart(labels, values, label = "Orders") {
  const width = 620;
  const height = 250;
  const pad = { top: 18, right: 20, bottom: 34, left: 36 };
  const max = Math.max(1, ...values);
  const points = values.map((value, index) => {
    const x = pad.left + index * ((width - pad.left - pad.right) / Math.max(1, values.length - 1));
    const y = height - pad.bottom - (value / max) * (height - pad.top - pad.bottom);
    return [x, y];
  });
  const svg = svgNode("svg", { viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": `${label} over the last ${labels.length} days` });
  for (let i = 0; i < 4; i += 1) {
    const y = pad.top + i * ((height - pad.top - pad.bottom) / 3);
    svg.append(svgNode("line", { x1: pad.left, y1: y, x2: width - pad.right, y2: y, stroke: "#d7e0ea", "stroke-width": 1 }));
  }
  svg.append(svgNode("polyline", {
    points: points.map((point) => point.join(",")).join(" "),
    fill: "none",
    stroke: "#1565c0",
    "stroke-width": 3,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  }));
  points.forEach(([x, y], index) => {
    svg.append(svgNode("circle", { cx: x, cy: y, r: 4, fill: "#1565c0" }));
    chartText(svg, x, height - 12, labels[index], { "text-anchor": "middle" });
  });
  return svg;
}
