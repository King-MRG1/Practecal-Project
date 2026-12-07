import { queryString, request } from "./http.js";

export function entityApi(entity) {
  const list = (query = {}) => request(`/${entity}${queryString(query)}`);
  return {
    list,
    get: (id) => request(`/${entity}/${id}`),
    create: (record) => request(`/${entity}`, { method: "POST", body: record }),
    update: (id, record) => request(`/${entity}/${id}`, { method: "PUT", body: record }),
    delete: (id) => request(`/${entity}/${id}`, { method: "DELETE" }),
    async all() {
      const pageSize = 100;
      const firstPage = await list({ page: 1, limit: pageSize });
      if (!Array.isArray(firstPage?.items) || !Number.isInteger(firstPage.total)) {
        throw new Error(`The ${entity} list response is incomplete.`);
      }
      const items = [...firstPage.items];
      const pageCount = Math.ceil(firstPage.total / pageSize);
      for (let page = 2; page <= pageCount; page += 1) {
        const result = await list({ page, limit: pageSize });
        if (!Array.isArray(result?.items)) throw new Error(`The ${entity} list response is incomplete.`);
        items.push(...result.items);
      }
      return items;
    },
  };
}
