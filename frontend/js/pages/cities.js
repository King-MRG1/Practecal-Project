import { citiesApi } from "../api/cities.api.js";
import { governoratesApi } from "../api/governorates.api.js";
import { populateGovernorateSelect } from "../ui/locationFields.js";
import { createEntityPage, moneyColumn } from "./pageFactory.js";

const columns = [
  { key: "id", label: "#" },
  { key: "city", label: "City name" },
  moneyColumn("shippingFee", "Shipping fee"),
  moneyColumn("pickupFee", "Pick up fee"),
  { key: "status", label: "State" },
];
const page = createEntityPage({
  api: citiesApi,
  title: "Manage Cities",
  tableTitle: "Table of Cities",
  singular: "City",
  createLabel: "New city",
  columns,
  filters: [{
    key: "governorateId",
    label: "governorates",
    loadOptions: async () => (await governoratesApi.all()).map((item) => ({ value: item.id, label: item.governorate })),
  }],
  fields: [
    { label: "Governorate", name: "governorateId", type: "select", required: true, options: [{ value: "", label: "Select governorate" }] },
    { label: "City", name: "city", required: true },
    { label: "Shipping fee (EGP)", name: "shippingFee", type: "number", required: true, step: "0.01" },
    { label: "Pickup fee (EGP)", name: "pickupFee", type: "number", required: true, step: "0.01" },
  ],
  editFields: [
    { label: "Governorate", name: "governorateId", type: "select", required: true, options: [{ value: "", label: "Select governorate" }] },
    { label: "City", name: "city", required: true },
    { label: "Shipping fee (EGP)", name: "shippingFee", type: "number", required: true, step: "0.01" },
    { label: "Pickup fee (EGP)", name: "pickupFee", type: "number", required: true, step: "0.01" },
    { label: "Status", name: "status", type: "select", required: true, options: [{ value: "Active", label: "Active" }, { value: "Inactive", label: "Inactive" }] },
  ],
  afterBuildForm: (form) => populateGovernorateSelect(form),
  afterBuildEditForm: async (form, row) => {
    await populateGovernorateSelect(form);
    form.querySelector('[name="governorateId"]').value = String(row.governorateId);
  },
  onUpdate: async (row, values) => citiesApi.update(row.id, {
    governorateId: Number(values.governorateId),
    city: values.city,
    shippingFee: Number(values.shippingFee),
    pickupFee: Number(values.pickupFee),
    status: values.status,
  }),
  onCreate: async (values) => {
    const governorateId = Number(values.governorateId);
    return citiesApi.create({ ...values, governorateId, shippingFee: Number(values.shippingFee), pickupFee: Number(values.pickupFee), status: "Active" });
  },
  actions: [{ label: "Manage", inert: true }],
});
export const render = page.render;
export const destroy = page.destroy;
