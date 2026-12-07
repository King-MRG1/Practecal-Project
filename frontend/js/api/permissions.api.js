import { queryString, request } from "./http.js";

export const permissionsApi = {
  list: (query = {}) => request(`/permissions${queryString(query)}`),
  save: (permissions) => request("/permissions", { method: "PUT", body: permissions }),
};
