import { permissionsApi } from "../api/permissions.api.js";
import { rolesApi } from "../api/roles.api.js";
import { element, pageHeader, button, field } from "../ui/dom.js";
import { createModal } from "../ui/modal.js";
import { toast } from "../ui/toast.js";

const pages = [
  "Control Panel",
  "Orders",
  "Employees",
  "Traders",
  "Delivery Agents",
  "Cities",
  "Regions",
  "Trader View",
  "Settings",
  "Permissions",
  "Financial Report",
];
const operations = ["Display", "Add", "Edit", "Delete"];
let disposed = false;

function renderMatrix(root, roles, savedPermissions) {
  const table = element("table", { className: "data-table permission-table" });
  const head = element("thead");
  const roleHeader = element("tr");
  roleHeader.append(element("th", { text: "Page / operation" }));
  roles.forEach((role) => roleHeader.append(element("th", { colSpan: 4, text: role.role })));
  const operationHeader = element("tr");
  operationHeader.append(element("th", { text: " " }));
  roles.forEach(() => operations.forEach((operation) => operationHeader.append(element("th", { text: operation }))));
  head.append(roleHeader, operationHeader);
  const body = element("tbody");
  const checkboxMap = new Map();
  pages.forEach((page) => {
    const row = element("tr");
    row.append(element("th", { scope: "row", text: page }));
    roles.forEach((role) => operations.forEach((operation) => {
      const key = `${role.id}:${page}:${operation.toLowerCase()}`;
      const checkbox = element("input", { type: "checkbox", checked: Boolean(savedPermissions[key]), "aria-label": `${role.role} ${operation} ${page}` });
      checkboxMap.set(key, checkbox);
      row.append(element("td", {}, [checkbox]));
    }));
    body.append(row);
  });
  table.append(head, body);
  const panel = element("section", { className: "panel" }, [
    element("div", { className: "table-header" }, [element("h2", { text: "Role permissions" })]),
    element("div", { className: "table-section" }, [table]),
    element("div", { className: "permission-footer" }, [
      button("Save changes", "panalBtn action-orange", async () => {
        const values = Object.fromEntries([...checkboxMap].map(([key, checkbox]) => [key, checkbox.checked]));
        try {
          await permissionsApi.save({ matrix: values });
          toast("Permission changes saved.");
        } catch (error) {
          toast(error instanceof Error ? error.message : "Could not save permissions.", "error");
        }
      }),
    ]),
  ]);
  root.append(panel);
}

export async function render(root) {
  disposed = false;
  const wrapper = element("section", { className: "container" });
  wrapper.append(pageHeader("Manage Permissions", "Configure role access by page and operation", [
    button("New Role", "panalBtn action-orange", () => openRoleForm(root)),
  ]));
  const loading = element("div", { className: "loading-state", text: "Loading roles…" });
  wrapper.append(loading);
  root.replaceChildren(wrapper);
  try {
    const [rolesResponse, permissionsResponse] = await Promise.all([
      rolesApi.list(),
      permissionsApi.list({ page: 1, limit: 100 }),
    ]);
    if (disposed) return;
    const saved = {};
    for (const item of permissionsResponse.items) Object.assign(saved, item.matrix || {});
    loading.remove();
    renderMatrix(wrapper, rolesResponse.items, saved);
  } catch (error) {
    if (disposed) return;
    loading.className = "error-state";
    loading.textContent = error instanceof Error ? error.message : "Could not load roles.";
  }
}

function openRoleForm(root) {
  const form = element("div", { className: "modalForm" }, [
    field("Role name", "role", "text", { required: true }),
    field("Description", "description", "text", { fullWidth: true }),
  ]);
  createModal("Add New Role", form, async (data) => {
    const values = Object.fromEntries(data.entries());
    await rolesApi.create(values);
    toast("Role saved.");
    await render(root);
  }, "Save Role");
}

export function destroy() {
  disposed = true;
}
