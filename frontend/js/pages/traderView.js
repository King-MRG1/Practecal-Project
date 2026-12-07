import { ordersApi } from "../api/orders.api.js";
import { createEntityPage, moneyColumn } from "./pageFactory.js";
import { buildOrderForm, orderValues } from "./orderForm.js";
import { createModal } from "../ui/modal.js";
import { element } from "../ui/dom.js";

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

const columns = [
  { key: "orderNumber", label: "#" },
  { key: "status", label: "State" },
  { key: "customer", label: "Customer" },
  { key: "region", label: "Region / estate" },
  { key: "city", label: "City" },
  moneyColumn("amount", "Order cost"),
  moneyColumn("shippingFee", "Shipping fee"),
  { key: "display", label: "Display", format: (value) => value || "Visible" },
];
const page = createEntityPage({
  api: ordersApi,
  title: "Trader View",
  tableTitle: "My Orders",
  singular: "Order",
  createLabel: "New order",
  columns,
  tabs: [
    { label: "All orders", value: "" },
    { label: "Pending", value: "Pending" },
    { label: "In transit", value: "In transit" },
    { label: "Delivered", value: "Delivered" },
  ],
  buildForm: buildOrderForm,
  onCreate: async (values, form) => ordersApi.create(orderValues(values, form)),
  submitLabel: "Add Order",
  actions: [{ label: "Manage", inert: true }],
  onManage: viewOrder,
});
export const render = page.render;
export const destroy = page.destroy;
