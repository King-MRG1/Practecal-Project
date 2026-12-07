import { svgNode, chartText } from "./svg.js";

export function barChart(labels, values) {
  const width = 760;
  const height = 270;
  const pad = { top: 16, right: 16, bottom: 32, left: 38 };
  const max = Math.max(1, ...values);
  const available = width - pad.left - pad.right;
  const step = available / Math.max(1, values.length);
  const svg = svgNode("svg", { viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": "Revenue over the last 30 days" });
  for (let i = 0; i < 4; i += 1) {
    const y = pad.top + i * ((height - pad.top - pad.bottom) / 3);
    svg.append(svgNode("line", { x1: pad.left, y1: y, x2: width - pad.right, y2: y, stroke: "#d7e0ea" }));
  }
  values.forEach((value, index) => {
    const barHeight = (value / max) * (height - pad.top - pad.bottom);
    const bar = svgNode("rect", {
      x: pad.left + index * step + step * 0.18,
      y: height - pad.bottom - barHeight,
      width: Math.max(2, step * 0.64),
      height: barHeight,
      rx: 3,
      fill: "#1565c0",
    });
    svg.append(bar);
    if (index % 3 === 0 || index === values.length - 1) {
      chartText(svg, pad.left + index * step + step / 2, height - 9, labels[index], { "text-anchor": "middle" });
    }
  });
  return svg;
}
