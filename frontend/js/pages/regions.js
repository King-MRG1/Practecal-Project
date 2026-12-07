import { regionsApi } from "../api/regions.api.js";
import { governoratesApi } from "../api/governorates.api.js";
import { citiesApi } from "../api/cities.api.js";
import { element } from "../ui/dom.js";
import { bindCityToGovernorate } from "../ui/locationFields.js";
import { createEntityPage, moneyColumn } from "./pageFactory.js";

const columns = [
  { key: "region", label: "Region / estate" },
  { key: "governorate", label: "Governorate" },
  { key: "city", label: "City" },
  moneyColumn("shippingFee", "Shipping fee"),
  moneyColumn("deliveryFee", "Delivery fee"),
];
const page = createEntityPage({
  api: regionsApi,
  title: "Manage Regions",
  tableTitle: "Table of Regions",
  singular: "Region",
  createLabel: "New region",
  columns,
  filters: [{
    key: "governorateId",
    label: "governorates",
    loadOptions: async () => (await governoratesApi.all()).map((item) => ({ value: item.id, label: item.governorate })),
  }],
  fields: [
    { label: "Governorate", name: "governorateId", type: "select", required: true, options: [{ value: "", label: "Select governorate" }] },
    { label: "City", name: "cityId", type: "select", required: true, options: [{ value: "", label: "Select city" }] },
    { label: "Region / estate", name: "region", required: true },
    { label: "Shipping fee (EGP)", name: "shippingFee", type: "number", required: true, step: "0.01" },
    { label: "Delivery fee (EGP)", name: "deliveryFee", type: "number", required: true, step: "0.01" },
  ],
  editFields: [
    { label: "City", name: "cityId", type: "select", required: true, options: [{ value: "", label: "Select city" }] },
    { label: "Region / estate", name: "region", required: true },
    { label: "Shipping fee (EGP)", name: "shippingFee", type: "number", required: true, step: "0.01" },
    { label: "Delivery fee (EGP)", name: "deliveryFee", type: "number", required: true, step: "0.01" },
  ],
  afterBuildForm: bindCityToGovernorate,
  afterBuildEditForm: async (form, row) => {
    const select = form.querySelector('[name="cityId"]');
    const cities = await citiesApi.all();
    select.replaceChildren(
      element("option", { value: "", text: "Select city" }),
      ...cities.map((city) => element("option", { value: city.id, text: `${city.governorate} — ${city.city}` })),
    );
    select.value = String(row.cityId);
  },
  onUpdate: async (row, values) => regionsApi.update(row.id, {
    cityId: Number(values.cityId),
    region: values.region,
    shippingFee: Number(values.shippingFee),
    deliveryFee: Number(values.deliveryFee),
  }),
  onCreate: async (values) => {
    const cityId = Number(values.cityId);
    return regionsApi.create({
      cityId,
      region: values.region,
      shippingFee: Number(values.shippingFee),
      deliveryFee: Number(values.deliveryFee),
    });
  },
  actions: [{ label: "Manage", inert: true }],
});
export const render = page.render;
export const destroy = page.destroy;
