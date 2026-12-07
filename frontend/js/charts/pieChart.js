import { svgNode, chartText } from "./svg.js";

const colors = ["#1565c0", "#00a6a6", "#e5a11a", "#d64545"];

export function pieChart(items) {
  const size = 240;
  const center = size / 2;
  const radius = 82;
  const total = items.reduce((sum, item) => sum + Number(item.value || 0), 0);
  const svg = svgNode("svg", { viewBox: `0 0 ${size} ${size}`, role: "img", "aria-label": "Order status breakdown" });
  if (!total) {
    svg.append(svgNode("circle", { cx: center, cy: center, r: radius, fill: "#d7e0ea" }));
    chartText(svg, center, center + 4, "No data", { "text-anchor": "middle" });
    return svg;
  }
  let start = -Math.PI / 2;
  items.forEach((item, index) => {
    const angle = (Number(item.value || 0) / total) * Math.PI * 2;
    const end = start + angle;
    const x1 = center + radius * Math.cos(start);
    const y1 = center + radius * Math.sin(start);
    const x2 = center + radius * Math.cos(end);
    const y2 = center + radius * Math.sin(end);
    const path = svgNode("path", {
      d: `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${angle > Math.PI ? 1 : 0} 1 ${x2} ${y2} Z`,
      fill: colors[index % colors.length],
    });
    svg.append(path);
    start = end;
  });
  svg.append(svgNode("circle", { cx: center, cy: center, r: 46, fill: "white" }));
  chartText(svg, center, center + 4, `${total}`, { "text-anchor": "middle", fill: "#1f2937", "font-size": 20, "font-weight": 700 });
  return svg;
}
