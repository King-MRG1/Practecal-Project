import { citiesApi } from "../api/cities.api.js";
import { governoratesApi } from "../api/governorates.api.js";
import { element } from "./dom.js";
import { toast } from "./toast.js";

export async function populateGovernorateSelect(form, name = "governorateId") {
  const select = form.querySelector(`[name="${name}"]`);
  if (!select) return;
  select.disabled = true;
  try {
    const governorates = await governoratesApi.all();
    select.replaceChildren(
      element("option", { value: "", text: "Select governorate" }),
      ...governorates.map((item) => element("option", { value: item.id, text: item.governorate })),
    );
    select.disabled = false;
  } catch (error) {
    toast(error instanceof Error ? error.message : "Could not load governorates.", "error");
  }
}

export function bindCityToGovernorate(form, pairs = [{ governorateName: "governorateId", cityName: "cityId" }], initialValues = {}) {
  const selects = pairs.map(({ governorateName, cityName }) => ({
    governorate: form.querySelector(`[name="${governorateName}"]`),
    city: form.querySelector(`[name="${cityName}"]`),
    governorateName,
    cityName,
  })).filter(({ governorate, city }) => governorate && city);
  if (!selects.length) return;
  for (const pair of selects) {
    pair.governorate.disabled = true;
    pair.city.disabled = true;
  }

  return Promise.all([governoratesApi.all(), citiesApi.all()]).then(([governorates, cities]) => {
    for (const { governorate, city, governorateName, cityName } of selects) {
      governorate.replaceChildren(
        element("option", { value: "", text: "Select governorate" }),
        ...governorates.map((item) => element("option", { value: item.id, text: item.governorate })),
      );
      governorate.disabled = false;
      const refresh = () => {
        const options = cities.filter((item) => Number(item.governorateId) === Number(governorate.value));
        city.replaceChildren(
          element("option", { value: "", text: "Select city" }),
          ...options.map((item) => element("option", { value: item.id, text: item.city })),
        );
        city.disabled = options.length === 0;
      };
      governorate.addEventListener("change", refresh);
      if (initialValues[governorateName] !== undefined) governorate.value = String(initialValues[governorateName] ?? "");
      refresh();
      if (initialValues[cityName] !== undefined) city.value = String(initialValues[cityName] ?? "");
    }
  }).catch((error) => {
    toast(error instanceof Error ? error.message : "Could not load city options.", "error");
  });
}
