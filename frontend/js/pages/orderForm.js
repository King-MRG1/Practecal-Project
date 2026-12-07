import { citiesApi } from "../api/cities.api.js";
import { governoratesApi } from "../api/governorates.api.js";
import { regionsApi } from "../api/regions.api.js";
import { settingsApi } from "../api/settings.api.js";
import { tradersApi } from "../api/traders.api.js";
import { element, field } from "../ui/dom.js";
import { toast } from "../ui/toast.js";

function appendOptions(select, options, label) {
  if (!options.length) throw new Error(`Configure at least one ${label} before creating an order.`);
  for (const option of options) {
    select.append(element("option", { value: option.value, text: option.label }));
  }
  select.disabled = false;
}

function productRow() {
  const row = element("tr");
  row.append(
    element("td", {}, [element("input", { name: "productName", placeholder: "Product name", required: true })]),
    element("td", {}, [element("input", { name: "quantity", type: "number", min: "1", value: "1", required: true })]),
    element("td", {}, [element("input", { name: "weight", type: "number", min: "0", step: "0.01", placeholder: "0.5", required: true })]),
    element("td", {}, [element("button", {
      type: "button",
      className: "table-action-button",
      text: "Delete",
      onClick: () => row.remove(),
    })]),
  );
  return row;
}

export function buildOrderForm() {
  const form = element("div", { className: "modalForm order-form" });
  const addSection = (title) => form.append(element("h3", { text: title }));
  addSection("Trader and shipping data");
  const traderSelect = field("Trader", "traderId", "select", { required: true, options: [{ value: "", label: "Select trader" }] });
  traderSelect.querySelector("select").id = "order-trader";
  const traderDetails = element("div", { className: "trader-Data full-width" }, [
    element("strong", { text: "Trader details" }),
    element("p", { text: "Choose a trader to display contact details." }),
  ]);
  form.append(traderSelect);

  addSection("Customer data");
  form.append(
    field("Customer name", "customer", "text", { required: true, placeholder: "Customer name" }),
    field("Phone", "phone", "tel", { required: true, placeholder: "01000000000" }),
    field("Phone 2", "phone2", "tel", { placeholder: "Optional" }),
    field("Email", "email", "email", { placeholder: "name@example.com" }),
  );

  addSection("Delivery address");
  const governorate = field("Governorate", "governorateId", "select", { required: true, options: [{ value: "", label: "Select governorate" }] });
  const city = field("City", "cityId", "select", { required: true, options: [{ value: "", label: "Select city" }] });
  const region = field("Region / estate", "regionId", "select", { required: true, options: [{ value: "", label: "Select region" }] });
  const governorateSelect = governorate.querySelector("select");
  const citySelect = city.querySelector("select");
  const regionSelect = region.querySelector("select");
  const branchField = field("Branch", "branchId", "select", { required: true, options: [{ value: "", label: "Select branch" }] });
  const branchSelect = branchField.querySelector("select");
  const shippingField = field("Shipping type", "shippingType", "select", { required: true, options: [{ value: "", label: "Select shipping type" }] });
  const paymentField = field("Payment type", "paymentType", "select", { required: true, options: [{ value: "", label: "Select payment type" }] });
  const shippingSelect = shippingField.querySelector("select");
  const paymentSelect = paymentField.querySelector("select");
  governorateSelect.disabled = true;
  citySelect.disabled = true;
  regionSelect.disabled = true;
  branchSelect.disabled = true;
  shippingSelect.disabled = true;
  paymentSelect.disabled = true;
  governorateSelect.addEventListener("change", () => {
    if (!addressData) return;
    const matches = addressData.cities.filter((item) => Number(item.governorateId) === Number(governorateSelect.value));
    citySelect.replaceChildren(element("option", { value: "", text: "Select city" }), ...matches.map((item) => element("option", { value: item.id, text: item.city })));
    citySelect.disabled = !matches.length;
    regionSelect.replaceChildren(element("option", { value: "", text: "Select region" }));
    regionSelect.disabled = true;
  });
  let addressData;
  citySelect.addEventListener("change", () => {
    if (!addressData) return;
    const matches = addressData.regions.filter((item) => Number(item.cityId) === Number(citySelect.value));
    regionSelect.replaceChildren(element("option", { value: "", text: "Select region" }), ...matches.map((item) => element("option", { value: item.id, text: item.region })));
    regionSelect.disabled = !matches.length;
  });
  form.append(governorate, city, region, field("Street / address", "address", "text", { required: true, placeholder: "Street and building", fullWidth: true }));
  const inside = element("label", { className: "full-width" }, [
    element("input", { name: "insideStreet", type: "checkbox" }),
    "Inside street",
  ]);
  form.append(inside);
  form.append(branchField);

  addSection("Products");
  const table = element("table");
  table.append(element("thead", {}, [element("tr", {}, [
    element("th", { text: "Product name" }),
    element("th", { text: "Quantity" }),
    element("th", { text: "Weight (kg)" }),
    element("th", { text: "Delete" }),
  ])]));
  const tbody = element("tbody");
  tbody.append(productRow());
  table.append(tbody);
  const addProduct = element("button", {
    type: "button",
    className: "panalBtn action-white",
    text: "Add new product",
    onClick: () => tbody.append(productRow()),
  });
  form.append(element("div", { className: "product-list full-width" }, [table, addProduct]));

  addSection("Shipping details");
  form.append(
    shippingField,
    paymentField,
    field("Order cost (EGP)", "amount", "number", { required: true, step: "0.01", min: 0, placeholder: "0.00" }),
    field("Total weight (kg)", "totalWeight", "number", { required: true, step: "0.01", min: 0, placeholder: "0.00" }),
    field("Notes", "notes", "textarea", { fullWidth: true }),
  );
  form.append(traderDetails);

  Promise.all([
    tradersApi.all(),
    citiesApi.all(),
    regionsApi.all(),
    governoratesApi.all(),
    settingsApi.options("branches"),
    settingsApi.options("shipping-types"),
    settingsApi.options("payment-types"),
  ]).then(([traders, cities, regions, governorates, branches, shippingTypes, paymentTypes]) => {
    addressData = { cities, regions };
    for (const item of governorates) governorateSelect.append(element("option", { value: item.id, text: item.governorate }));
    governorateSelect.disabled = false;
    appendOptions(branchSelect, branches, "branch");
    appendOptions(shippingSelect, shippingTypes, "shipping type");
    appendOptions(paymentSelect, paymentTypes, "payment type");
    for (const trader of traders) traderSelect.querySelector("select").append(element("option", { value: trader.id, text: trader.trader }));
    traderSelect.querySelector("select").addEventListener("change", () => {
      const selected = traders.find((item) => String(item.id) === traderSelect.querySelector("select").value);
      traderDetails.replaceChildren(
        element("strong", { text: "Trader details" }),
        element("label", {}, ["Trader phone", element("input", { type: "text", readOnly: true, value: selected?.phone || "" })]),
        element("label", {}, ["Trader address", element("input", { type: "text", readOnly: true, value: selected?.address || "" })]),
      );
    });
  }).catch((error) => toast(error instanceof Error ? error.message : "Could not load options for the order form.", "error"));
  return form;
}

export function orderValues(values, form) {
  if (!values.governorateId || !values.cityId || !values.regionId) {
    throw new Error("Select a governorate, city, and region.");
  }
  if (!values.traderId) throw new Error("Select a trader.");
  const traderId = Number(values.traderId);
  const names = [...form.querySelectorAll('[name="productName"]')];
  const quantities = [...form.querySelectorAll('[name="quantity"]')];
  const weights = [...form.querySelectorAll('[name="weight"]')];
  const products = names.map((input, index) => ({
    name: input.value.trim(),
    quantity: Number(quantities[index]?.value || 0),
    weight: Number(weights[index]?.value || 0),
  })).filter((item) => item.name);
  if (!products.length) throw new Error("Add at least one product.");
  const amount = Number(values.amount);
  return {
    traderId,
    customer: String(values.customer || "").trim(),
    phone: values.phone,
    phone2: values.phone2 || "",
    email: values.email || "",
    governorateId: Number(values.governorateId),
    cityId: Number(values.cityId),
    regionId: Number(values.regionId),
    address: values.address,
    insideStreet: Boolean(form.querySelector('[name="insideStreet"]').checked),
    branchId: Number(values.branchId),
    products,
    amount,
    totalWeight: Number(values.totalWeight),
    shippingType: values.shippingType,
    paymentType: values.paymentType,
    notes: values.notes || "",
  };
}
