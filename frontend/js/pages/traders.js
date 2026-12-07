import { tradersApi } from "../api/traders.api.js";
import { getCurrentUser } from "../api/authStore.js";
import { bindCityToGovernorate } from "../ui/locationFields.js";
import { createEntityPage } from "./pageFactory.js";

const columns = [
  { key: "trader", label: "Trader" },
  { key: "store", label: "Store" },
  { key: "city", label: "City" },
  { key: "receiveFeePercent", label: "Receive fee", format: (value) => `${Number(value)}%` },
  { key: "rejectionPercent", label: "Rejection percentage", format: (value) => `${Number(value)}%` },
  { key: "ordersCount", label: "N. orders" },
  { key: "status", label: "State" },
  { key: "sendReport", label: "Send report" },
];

const page = createEntityPage({
  api: tradersApi,
  title: "Manage Traders",
  tableTitle: "Table of Traders",
  singular: "Trader",
  createLabel: "New trader",
  columns,
  fields: [
    { label: "Trader name", name: "trader", required: true },
    { label: "Store name", name: "store", required: true },
    { label: "Email", name: "email", type: "email", required: true },
    { label: "Password", name: "password", type: "password", required: true },
    { label: "Phone", name: "phone", type: "tel" },
    { label: "Governorate", name: "governorateId", type: "select", required: true, options: [{ value: "", label: "Select governorate" }] },
    { label: "City", name: "cityId", type: "select", required: true, options: [{ value: "", label: "Select city" }] },
    { label: "Address", name: "address", fullWidth: true },
    { type: "section", label: "Pricing" },
    { label: "Receive fee (%)", name: "receiveFeePercent", type: "number", step: "0.01", min: 0, max: 100, required: true },
    { label: "Rejection percentage (%)", name: "rejectionPercent", type: "number", step: "0.01", min: 0, max: 100, required: true },
    { label: "Special pricing", name: "specialPricing", type: "checkbox" },
    { label: "Pricing governorate", name: "pricingGovernorateId", type: "select", options: [{ value: "", label: "Select governorate" }] },
    { label: "Pricing city", name: "pricingCityId", type: "select", options: [{ value: "", label: "Select city" }] },
    { label: "Special price (EGP)", name: "specialPrice", type: "number", step: "0.01" },
  ],
  editFields: [
    { label: "Trader name", name: "trader", required: true },
    { label: "Store name", name: "store", required: true },
    { label: "Email", name: "email", type: "email", required: true },
    { label: "Phone", name: "phone", type: "tel" },
    { label: "Governorate", name: "governorateId", type: "select", required: true, options: [{ value: "", label: "Select governorate" }] },
    { label: "City", name: "cityId", type: "select", required: true, options: [{ value: "", label: "Select city" }] },
    { label: "Address", name: "address", fullWidth: true },
    { type: "section", label: "Pricing" },
    { label: "Receive fee (%)", name: "receiveFeePercent", type: "number", step: "0.01", min: 0, max: 100, required: true },
    { label: "Rejection percentage (%)", name: "rejectionPercent", type: "number", step: "0.01", min: 0, max: 100, required: true },
    { label: "Special pricing", name: "specialPricing", type: "checkbox" },
    { label: "Pricing governorate", name: "pricingGovernorateId", type: "select", options: [{ value: "", label: "Select governorate" }] },
    { label: "Pricing city", name: "pricingCityId", type: "select", options: [{ value: "", label: "Select city" }] },
    { label: "Special price (EGP)", name: "specialPrice", type: "number", step: "0.01" },
    { label: "Send report", name: "sendReport", type: "select", required: true, options: [{ value: "Enabled", label: "Enabled" }, { value: "Disabled", label: "Disabled" }] },
    { label: "Status", name: "status", type: "select", required: true, options: [{ value: "Active", label: "Active" }, { value: "Inactive", label: "Inactive" }] },
  ],
  canEdit: () => getCurrentUser()?.role !== "Trader",
  afterBuildForm: (form) => bindCityToGovernorate(form, [
    { governorateName: "governorateId", cityName: "cityId" },
    { governorateName: "pricingGovernorateId", cityName: "pricingCityId" },
  ]),
  afterBuildEditForm: (form, row) => bindCityToGovernorate(form, [
    { governorateName: "governorateId", cityName: "cityId" },
    { governorateName: "pricingGovernorateId", cityName: "pricingCityId" },
  ], row),
  onUpdate: async (row, values) => tradersApi.update(row.id, {
    trader: values.trader,
    store: values.store,
    email: values.email,
    phone: values.phone || null,
    governorateId: Number(values.governorateId),
    cityId: Number(values.cityId),
    address: values.address || "",
    receiveFeePercent: Number(values.receiveFeePercent),
    rejectionPercent: Number(values.rejectionPercent),
    specialPricing: Boolean(values.specialPricing),
    pricingGovernorateId: values.pricingGovernorateId ? Number(values.pricingGovernorateId) : null,
    pricingCityId: values.pricingCityId ? Number(values.pricingCityId) : null,
    specialPrice: values.specialPrice === "" ? null : Number(values.specialPrice),
    sendReport: values.sendReport,
    status: values.status,
  }),
  onCreate: async (values) => {
    const cityId = Number(values.cityId);
    const governorateId = Number(values.governorateId);
    return tradersApi.create({
      ...values,
      cityId,
      governorateId,
      pricingCityId: Number(values.pricingCityId) || null,
      pricingGovernorateId: Number(values.pricingGovernorateId) || null,
      receiveFeePercent: Number(values.receiveFeePercent),
      rejectionPercent: Number(values.rejectionPercent),
      status: "Active",
      sendReport: "Enabled",
    });
  },
  actions: [{ label: "Manage", inert: true }],
});

export const render = page.render;
export const destroy = page.destroy;
