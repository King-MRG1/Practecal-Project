import { ordersApi } from "../api/orders.api.js";
import { createEntityPage, moneyColumn } from "./pageFactory.js";
import { buildOrderForm, orderValues } from "./orderForm.js";
import { toast } from "../ui/toast.js";
import { tradersApi } from "../api/traders.api.js";
import { settingsApi } from "../api/settings.api.js";
import { deliveriesApi } from "../api/deliveries.api.js";
import { createModal } from "../ui/modal.js";
import { element } from "../ui/dom.js";
import { getCurrentUser } from "../api/authStore.js";

const columns = [
  { key: "orderNumber", label: "Order ID" },
  { key: "trader", label: "Trader" },
  { key: "city", label: "City" },
  moneyColumn("amount", "Price"),
  moneyColumn("shippingFee", "Shipping fee"),
  { key: "shippingType", label: "Shipping type" },
  { key: "status", label: "State" },
  { key: "date", label: "Date" },
];

async function viewOrder(row) {
  const order = await ordersApi.get(row.id);
  const details = element("dl", { className: "record-details" });
  for (const [key, value] of Object.entries(order)) {
    details.append(
      element("dt", { text: key }),
      element("dd", { text: value === null || value === "" ? "—" : String(value) }),
    );
  }
  createModal("Order details", details, async () => {}, "Close");
}

async function manageOrder(row, refresh) {
  const role = getCurrentUser()?.role;
  if (["Accountant", "Trader"].includes(role)) {
    await viewOrder(row);
    return;
  }
  const canAssign = ["Admin", "Manager"].includes(role);
  const [statuses, deliveries] = await Promise.all([
    settingsApi.options("order-statuses"),
    canAssign ? deliveriesApi.all() : Promise.resolve([]),
  ]);
  const status = element("select", { name: "status", required: true });
  for (const option of statuses) status.append(element("option", { value: option.value, text: option.label }));
  status.value = row.status;
  const fields = [element("label", {}, ["Status", status])];
  if (canAssign) {
    const delivery = element("select", { name: "deliveryId" });
    delivery.append(element("option", { value: "", text: "Unassigned" }));
    for (const item of deliveries) {
      const branchIds = String(item.branchIds || "").split(",").map(Number);
      if (item.status === "Active" && branchIds.includes(Number(row.branchId))) {
        delivery.append(element("option", { value: item.id, text: item.delivery }));
      }
    }
    delivery.value = row.deliveryId ? String(row.deliveryId) : "";
    fields.push(element("label", {}, ["Delivery agent", delivery]));
  }
  const form = element("div", { className: "modalForm" }, fields);
  createModal("Manage Order", form, async (data) => {
    const values = Object.fromEntries(data.entries());
    const update = { status: values.status };
    if (canAssign) update.deliveryId = values.deliveryId || null;
    await ordersApi.update(row.id, update);
    toast("Order updated.");
    await refresh();
  }, "Save changes");
}

const page = createEntityPage({
  api: ordersApi,
  title: "Manage Orders",
  tableTitle: "Table of Orders",
  singular: "Order",
  createLabel: "New order",
  columns,
  tabs: [
    { label: "All orders", value: "" },
  ],
  loadTabs: async () => (await settingsApi.options("order-statuses")).map((item) => ({ label: item.label, value: item.value })),
  filters: [
    {
      key: "branchId",
      label: "branches",
      loadOptions: () => settingsApi.options("branches"),
    },
    {
      key: "traderId",
      label: "traders",
      loadOptions: async () => (await tradersApi.all()).map((item) => ({ value: item.id, label: item.trader })),
    },
    { key: "startDate", label: "start date", type: "date" },
    { key: "endDate", label: "end date", type: "date" },
  ],
  buildForm: buildOrderForm,
  onCreate: async (values, form) => ordersApi.create(orderValues(values, form)),
  submitLabel: "Add Order",
  actions: [{ label: "Manage", inert: true }],
  onManage: manageOrder,
});

export const render = page.render;
export const destroy = page.destroy;
