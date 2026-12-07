import { queryString, request } from "./http.js";
export const financialReportApi = {
  get: (filters = {}) => request(`/financial-report${queryString(filters)}`),
};
