import { employeesApi } from "../api/employees.api.js";
import { rolesApi } from "../api/roles.api.js";
import { settingsApi } from "../api/settings.api.js";
import { element } from "../ui/dom.js";
import { toast } from "../ui/toast.js";
import { createEntityPage } from "./pageFactory.js";

const choices = (values) => values.map((value) => ({ value, label: value }));
const populateEmployeeOptions = (form, row) => {
  const branchSelect = form.querySelector('[name="branchId"]');
  const roleSelect = form.querySelector('[name="roleId"]');
  branchSelect.disabled = true;
  roleSelect.disabled = true;
  return Promise.all([settingsApi.options("branches"), rolesApi.all()]).then(([branches, roles]) => {
    for (const branch of branches) branchSelect.append(element("option", { value: branch.value, text: branch.label }));
    for (const role of roles) roleSelect.append(element("option", { value: role.id, text: role.role }));
    branchSelect.disabled = branches.length === 0;
    roleSelect.disabled = roles.length === 0;
    if (row) {
      branchSelect.value = String(row.branchId ?? "");
      roleSelect.value = String(row.roleId);
    }
  }).catch((error) => {
    toast(error instanceof Error ? error.message : "Could not load employee options.", "error");
  });
};
const columns = [
  { key: "employee", label: "Employee" },
  { key: "email", label: "Email" },
  { key: "role", label: "Role" },
  { key: "branch", label: "Branch" },
  { key: "bank", label: "Bank" },
  { key: "status", label: "State" },
];
const page = createEntityPage({
  api: employeesApi,
  title: "Manage Employees",
  tableTitle: "Table of Employees",
  singular: "Employee",
  createLabel: "New employee",
  columns,
  fields: [
    { label: "Full name", name: "employee", required: true },
    { label: "Email", name: "email", type: "email", required: true },
    { label: "Password", name: "password", type: "password", required: true },
    { label: "Phone", name: "phone", type: "tel", required: true },
    { label: "Branch", name: "branchId", type: "select", options: [{ value: "", label: "Select branch" }] },
    { label: "Bank", name: "bank", type: "select", options: choices(["National Bank of Egypt", "Banque Misr", "Commercial International Bank"]) },
    { label: "Role", name: "roleId", type: "select", required: true, options: [{ value: "", label: "Select role" }] },
    { label: "Address", name: "address", fullWidth: true },
  ],
  editFields: [
    { label: "Full name", name: "employee", required: true },
    { label: "Email", name: "email", type: "email", required: true },
    { label: "Phone", name: "phone", type: "tel", required: true },
    { label: "Branch", name: "branchId", type: "select", options: [{ value: "", label: "No branch" }] },
    { label: "Bank", name: "bank", type: "select", options: choices(["National Bank of Egypt", "Banque Misr", "Commercial International Bank"]) },
    { label: "Role", name: "roleId", type: "select", required: true, options: [{ value: "", label: "Select role" }] },
    { label: "Address", name: "address", fullWidth: true },
    { label: "Status", name: "status", type: "select", required: true, options: [{ value: "Active", label: "Active" }, { value: "Inactive", label: "Inactive" }] },
  ],
  afterBuildForm: (form) => populateEmployeeOptions(form),
  afterBuildEditForm: (form, row) => populateEmployeeOptions(form, row),
  onUpdate: async (row, values) => employeesApi.update(row.id, {
    employee: values.employee,
    email: values.email,
    phone: values.phone,
    branchId: values.branchId ? Number(values.branchId) : null,
    bank: values.bank,
    roleId: Number(values.roleId),
    address: values.address || "",
    status: values.status,
  }),
  onCreate: async (values) => employeesApi.create({
    ...values,
    roleId: Number(values.roleId),
    branchId: Number(values.branchId) || null,
    status: "Active",
  }),
  actions: [{ label: "Manage", inert: true }],
});
export const render = page.render;
export const destroy = page.destroy;
