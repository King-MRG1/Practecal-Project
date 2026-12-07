import { dashboardApi } from "../api/dashboard.api.js";
import { element, pageHeader, button } from "../ui/dom.js";
import { dataTable } from "../ui/dataTable.js";
import { createModal } from "../ui/modal.js";
import { toast } from "../ui/toast.js";
import { lineChart } from "../charts/lineChart.js";
import { pieChart } from "../charts/pieChart.js";
import { ordersApi } from "../api/orders.api.js";
import { buildOrderForm, orderValues } from "./orderForm.js";
import { money } from "../utils/format.js";

let disposed = false;

export async function render(root) {
  disposed = false;
  const wrapper = element("section", { className: "container" });
  wrapper.append(pageHeader("Control Panel", "Shipment system overview", [
    button("Update", "panalBtn action-white", () => render(root)),
    button("New order", "panalBtn action-orange", () => openNewOrder(root)),
  ]));
  const state = element("div", { className: "loading-state", role: "status", text: "Loading dashboard…" });
  wrapper.append(state);
  root.replaceChildren(wrapper);
  try {
    const dashboard = await dashboardApi.get();
    if (disposed) return;
    const stats = element("div", { className: "dashboard-stats" });
    dashboard.stats.forEach((item, index) => {
      const value = index === 5 ? money(item.value) : String(item.value);
      stats.append(element("article", { className: "stat-card" }, [
        element("div", {}, [element("span", { text: item.label }), element("strong", { text: value })]),
        element("span", { className: "stat-icon", text: ["▤", "◷", "✓", "↩", "▣", "ج"][index] || "•", "aria-hidden": "true" }),
      ]));
    });
    const charts = element("div", { className: "dashboard-grid" });
    const linePanel = element("section", { className: "chart-panel" }, [
      element("h2", { text: "Order performance - last 7 days" }),
      lineChart(dashboard.days, dashboard.volumes),
    ]);
    const piePanel = element("section", { className: "chart-panel" }, [
      element("h2", { text: "Order status" }),
      pieChart(dashboard.categories),
      element("ul", {}, dashboard.categories.map((item) => element("li", { text: `${item.label}: ${item.value}` }))),
    ]);
    charts.append(linePanel, piePanel);
    const activity = element("section", { className: "panel" }, [
      element("div", { className: "table-heading" }, [element("h2", { text: "Last Actions" })]),
      element("div", { className: "activity-list" }, dashboard.lastActions.map((item) =>
        element("div", { className: "activity-item" }, [
          element("strong", { text: item.action }),
          element("span", { text: item.detail }),
          element("span", { text: item.time }),
        ]),
      )),
    ]);
    const recent = element("section", { className: "panel" });
    recent.append(
      element("div", { className: "table-heading" }, [
        element("h2", { text: "Last Orders" }),
        button("Show More", "button btn-muted", () => { window.location.hash = "#/orders"; }),
      ]),
      dataTable([
        { key: "orderNumber", label: "Order ID" },
        { key: "trader", label: "Trader" },
        { key: "amount", label: "Price", format: money },
        { key: "status", label: "State" },
      ], dashboard.recentOrders),
    );
    state.replaceWith(stats, charts, activity, recent);
  } catch (error) {
    if (disposed) return;
    state.className = "error-state";
    state.setAttribute("role", "alert");
    state.textContent = error instanceof Error ? error.message : "Could not load dashboard.";
  }
}

function openNewOrder(root) {
  createModal("Add New Order", buildOrderForm(), async (formData, form) => {
    const values = Object.fromEntries(formData.entries());
    const record = orderValues(values, form);
    await ordersApi.create(record);
    toast("Order saved.");
    await render(root);
  }, "Add Order");
}

export function destroy() {
  disposed = true;
}
