import { queryString, request } from "./http.js";

export const settingsApi = {
  list: (query = {}) => request(`/settings${queryString(query)}`),
  show: (key) => request(`/settings/value${queryString({ key })}`),
  update: (settingKey, settingValue) => request("/settings", {
    method: "PUT",
    body: { settingKey, settingValue },
  }),
  async options(key) {
    const options = await request(`/settings/options${queryString({ key })}`);
    if (!Array.isArray(options)) throw new Error(`The ${key} settings response is not a list.`);
    return options.map((item) => {
      if (typeof item === "string" && item.trim()) return { value: item, label: item };
      if (item && item.value !== undefined && typeof item.label === "string") return item;
      throw new Error(`The ${key} settings response contains an invalid option.`);
    });
  },
};
