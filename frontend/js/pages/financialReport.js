import { financialReportApi } from "../api/financialReport.api.js";
import { element, pageHeader, button, field } from "../ui/dom.js";
import { dataTable } from "../ui/dataTable.js";
import { money } from "../utils/format.js";
import { barChart } from "../charts/barChart.js";
import { tradersApi } from "../api/traders.api.js";
import { deliveriesApi } from "../api/deliveries.api.js";
import { settingsApi } from "../api/settings.api.js";
import { toast } from "../ui/toast.js";

let disposed = false;

const columns = [
  { key: "delivery", label: "Delivery" },
  { key: "branch", label: "Branch" },
  { key: "doneOrders", label: "Done orders" },
  { key: "totalAmount", label: "Total amount", format: money },
  { key: "commission", label: "Commission", format: money },
  { key: "netProfit", label: "Net profit", format: money },
];

export async function render(root) {
  disposed = false;
  const wrapper = element("section", { className: "container" });
  const actions = [button("PDF", "panalBtn action-orange", () => window.print())];
  wrapper.append(pageHeader("Financial Report", "Delivery amounts, commissions, and net profit", actions));
  const filterForm = element("form", { className: "panel filter-row" });
  const traderField = field("Trader", "trader", "select", { options: [{ value: "", label: "All traders" }] });
  const deliveryField = field("Delivery", "delivery", "select", { options: [{ value: "", label: "All deliveries" }] });
  const branchField = field("Branch", "branch", "select", { options: [{ value: "", label: "All branches" }] });
  filterForm.append(
    field("Start date", "startDate", "date"),
    field("End date", "endDate", "date"),
    traderField,
    deliveryField,
    branchField,
    element("button", { type: "submit", className: "panalBtn action-orange", text: "Search" }),
  );
  filterForm.addEventListener("submit", (event) => {
    event.preventDefault();
    loadReport(root, wrapper, Object.fromEntries(new FormData(filterForm).entries()));
  });
  wrapper.append(filterForm);
  const state = element("div", { className: "loading-state", text: "Loading report…" });
  wrapper.append(state);
  root.replaceChildren(wrapper);
  try {
    const [traders, deliveries, branches] = await Promise.all([
      tradersApi.all(),
      deliveriesApi.all(),
      settingsApi.options("branches"),
    ]);
    if (disposed) return;
    for (const trader of traders) traderField.querySelector("select").append(element("option", { value: trader.id, text: trader.trader }));
    for (const delivery of deliveries) deliveryField.querySelector("select").append(element("option", { value: delivery.id, text: delivery.delivery }));
    for (const branch of branches) branchField.querySelector("select").append(element("option", { value: branch.value, text: branch.label }));
  } catch (error) {
    if (disposed) return;
    state.className = "error-state";
    state.setAttribute("role", "alert");
    state.textContent = error instanceof Error ? error.message : "Could not load report filters.";
    return;
  }
  await loadReport(root, wrapper, {});
}

async function loadReport(root, wrapper, filters) {
  const old = wrapper.querySelector(".report-output");
  if (old) old.remove();
  const oldLoading = wrapper.querySelector(".loading-state");
  oldLoading?.remove();
  const state = element("div", { className: "loading-state", role: "status", text: "Loading report…" });
  wrapper.append(state);
  try {
    const result = await financialReportApi.get(filters);
    if (disposed) return;
    const output = element("div", { className: "report-output" });
    const totals = [
      { label: "Completed orders", value: String(result.totals.orders) },
      { label: "Total amount", value: money(result.totals.amount) },
      { label: "Commission", value: money(result.totals.commission) },
      { label: "Net profit", value: money(result.totals.netProfit) },
    ];
    output.append(element("div", { className: "financial-cards" }, totals.map((item) =>
      element("article", { className: "report-card" }, [
        element("p", { text: item.label }),
        element("h2", { text: item.value }),
      ]),
    )));
    const amountByDelivery = result.rows.reduce((groups, row) => {
      groups[row.delivery] = (groups[row.delivery] || 0) + Number(row.totalAmount);
      return groups;
    }, {});
    const deliveries = Object.keys(amountByDelivery);
    output.append(element("section", { className: "chart-panel report-chart" }, [
      element("h2", { text: "Revenue by delivery" }),
      barChart(deliveries, deliveries.map((delivery) => amountByDelivery[delivery])),
    ]));
    output.append(element("section", { className: "panel" }, [
      element("div", { className: "table-heading" }, [element("h2", { text: "Delegates indebtedness" })]),
      dataTable(columns, result.rows, [{ label: "View", inert: true }], "Action"),
    ]));
    state.remove();
    wrapper.append(output);
  } catch (error) {
    if (disposed) return;
    state.className = "error-state";
    state.setAttribute("role", "alert");
    state.textContent = error instanceof Error ? error.message : "Could not load report.";
  }
}

export function destroy() {
  disposed = true;
}
