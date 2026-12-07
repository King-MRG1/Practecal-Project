import { deliveriesApi } from "../api/deliveries.api.js";
import { settingsApi } from "../api/settings.api.js";
import { createEntityPage, moneyColumn } from "./pageFactory.js";
import { element } from "../ui/dom.js";
import { toast } from "../ui/toast.js";

const choices = (values) => values.map((value) => ({ value, label: value }));
const columns = [
  { key: "delivery", label: "Delivery agent" },
  { key: "branch", label: "Branch" },
  { key: "companyPercent", label: "Company percentage", format: (value) => `${Number(value)}%` },
  { key: "ordersCount", label: "Orders" },
  moneyColumn("amount", "Amount"),
  moneyColumn("commission", "Commission"),
  { key: "status", label: "State" },
];
const page = createEntityPage({
  api: deliveriesApi,
  title: "Manage Deliveries",
  tableTitle: "Table of Delivery Agents",
  singular: "Delivery Agent",
  createLabel: "New delivery",
  columns,
  fields: [
    { label: "Full name", name: "delivery", required: true },
    { label: "Email", name: "email", type: "email", required: true },
    { label: "Phone", name: "phone", type: "tel", required: true },
    { label: "Password", name: "password", type: "password", required: true },
    { type: "section", label: "Serviced branches" },
    { label: "Company percentage", name: "companyPercent", type: "number", required: true, step: "0.01", min: 0, max: 100 },
    { label: "Delivery percentage", name: "deliveryPercent", type: "number", step: "0.01", readOnly: true },
    { label: "Commission type", name: "commissionType", type: "select", options: choices(["Percentage", "Fixed fee"]) },
    { label: "Vehicle number", name: "vehicleNumber" },
    { label: "Address", name: "address", fullWidth: true },
  ],
  editFields: [
    { label: "Full name", name: "delivery", required: true },
    { label: "Email", name: "email", type: "email", required: true },
    { label: "Phone", name: "phone", type: "tel", required: true },
    { type: "section", label: "Serviced branches" },
    { label: "Company percentage", name: "companyPercent", type: "number", required: true, step: "0.01", min: 0, max: 100 },
    { label: "Delivery percentage", name: "deliveryPercent", type: "number", step: "0.01", readOnly: true },
    { label: "Commission type", name: "commissionType", type: "select", options: choices(["Percentage", "Fixed fee"]) },
    { label: "Vehicle number", name: "vehicleNumber" },
    { label: "Address", name: "address", fullWidth: true },
    { label: "Status", name: "status", type: "select", required: true, options: [{ value: "Active", label: "Active" }, { value: "Inactive", label: "Inactive" }] },
  ],
  afterBuildEditForm: async (form, row) => {
    const section = [...form.querySelectorAll("h3")].find((item) => item.textContent === "Serviced branches");
    const branchList = element("div", { className: "branch-option-list full-width" });
    section.after(branchList);
    const selected = new Set(String(row.branchIds || "").split(",").filter(Boolean));
    const branches = await settingsApi.options("branches");
    branchList.replaceChildren(...branches.map((branch) => element("label", {}, [
      element("input", { type: "checkbox", name: "branches", value: branch.value, checked: selected.has(String(branch.value)) }),
      branch.label,
    ])));
    const company = form.querySelector('[name="companyPercent"]');
    const delivery = form.querySelector('[name="deliveryPercent"]');
    const update = () => {
      delivery.value = company.value === "" ? "" : String(Math.max(0, 100 - Number(company.value)));
    };
    company.addEventListener("input", update);
  },
  onUpdate: async (row, values) => deliveriesApi.update(row.id, {
    delivery: values.delivery,
    email: values.email,
    phone: values.phone,
    branches: Array.isArray(values.branches) ? values.branches.map(Number) : [],
    companyPercent: Number(values.companyPercent),
    commissionType: values.commissionType,
    vehicleNumber: values.vehicleNumber || "",
    address: values.address || "",
    status: values.status,
  }),
  afterBuildForm: (form) => {
    const section = [...form.querySelectorAll("h3")].find((item) => item.textContent === "Serviced branches");
    const branchList = element("div", { className: "branch-option-list full-width" });
    section.after(branchList);
    settingsApi.options("branches").then((branches) => {
      branchList.replaceChildren(...branches.map((branch) => element("label", {}, [
        element("input", { type: "checkbox", name: "branches", value: branch.value }),
        branch.label,
      ])));
    }).catch((error) => {
      toast(error instanceof Error ? error.message : "Could not load branch options.", "error");
    });
    const company = form.querySelector('[name="companyPercent"]');
    const delivery = form.querySelector('[name="deliveryPercent"]');
    const update = () => {
      delivery.value = company.value === "" ? "" : String(Math.max(0, 100 - Number(company.value)));
    };
    company.addEventListener("input", update);
    settingsApi.show("delivery-commission").then(({ settingValue }) => {
      if (company.value === "") company.value = String(settingValue.companyPercent ?? "");
      update();
    }).catch((error) => {
      toast(error instanceof Error ? error.message : "Could not load delivery commission defaults.", "error");
    });
  },
  onCreate: async (values) => {
    const companyPercent = Number(values.companyPercent || 0);
    const branches = Array.isArray(values.branches) ? values.branches.map(Number) : [];
    return deliveriesApi.create({
      delivery: values.delivery,
      email: values.email,
      phone: values.phone,
      password: values.password,
      branches,
      companyPercent,
      commissionType: values.commissionType,
      vehicleNumber: values.vehicleNumber,
      address: values.address,
      status: "Active",
    });
  },
  actions: [{ label: "Manage", inert: true }],
});
export const render = page.render;
export const destroy = page.destroy;
