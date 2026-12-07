import { entityApi } from "./entity.api.js";

const api = entityApi("roles");
export const rolesApi = {
  ...api,
  list: (query = { page: 1, limit: 100 }) => api.list(query),
};
