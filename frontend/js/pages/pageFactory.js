import { DEFAULT_PAGE_SIZE } from "../config.js";
import { element, pageHeader, button, field } from "../ui/dom.js";
import { dataTable } from "../ui/dataTable.js";
import { pagination } from "../ui/pagination.js";
import { createModal } from "../ui/modal.js";
import { toast } from "../ui/toast.js";
import { money } from "../utils/format.js";
import { readForm } from "../utils/form.js";

export function createEntityPage(config) {
  let root;
  let currentPage = 1;
  let currentQuery = "";
  let currentStatus = "";
  let activeFilters = {};
  let requestSequence = 0;
  let disposed = false;
  let latestRows = [];
  let filterTimer;

  const load = async () => {
    const sequence = ++requestSequence;
    const tableHost = root.querySelector(".table-host");
    const paginationHost = root.querySelector(".pagination-host");
    tableHost.replaceChildren(element("div", { className: "loading-state", role: "status", text: "Loading records…" }));
    try {
      const result = await config.api.list({
        page: currentPage,
        limit: DEFAULT_PAGE_SIZE,
        q: currentQuery,
        status: currentStatus,
        ...activeFilters,
      });
      if (disposed || sequence !== requestSequence) return;
      latestRows = result.items || [];
      const actions = (config.actions || []).map((action) => (
        action.label === "Manage" && action.inert === true
          ? {
            ...action,
            inert: false,
            onClick: (row) => {
              openManage(row).catch((error) => toast(error instanceof Error ? error.message : "Could not open this record.", "error"));
            },
          }
          : action
      ));
      if (config.api.delete && config.showDelete !== false) {
        actions.push({
          label: "Delete",
          onClick: async (row) => {
            if (!window.confirm(`Delete this ${config.singular.toLowerCase()}? This cannot be undone.`)) return;
            try {
              await config.api.delete(row.id);
              toast(`${config.singular} deleted.`);
              await load();
            } catch (error) {
              toast(error instanceof Error ? error.message : `Could not delete this ${config.singular.toLowerCase()}.`, "error");
            }
          },
        });
      }
      tableHost.replaceChildren(dataTable(config.columns, latestRows, actions, config.actionHeader || "Actions"));
      paginationHost.replaceChildren(pagination(result, (page) => {
        currentPage = page;
        load();
      }));
      if (config.afterLoad) config.afterLoad(root, latestRows);
    } catch (error) {
      if (disposed || sequence !== requestSequence) return;
      const message = error instanceof Error ? error.message : "Could not load records.";
      tableHost.replaceChildren(element("div", { className: "error-state", role: "alert" }, [
        element("p", { text: message }),
        button("Try again", "panalBtn action-white", load),
      ]));
      paginationHost.replaceChildren();
    }
  };

  const openCreate = () => {
    const contents = config.buildForm ? config.buildForm() : buildForm(config.fields || []);
    config.afterBuildForm?.(contents);
    createModal(config.formTitle || `Add ${config.singular}`, contents, async (formData, form) => {
      const values = readForm(form);
      if (config.onCreate) await config.onCreate(values, form);
      else await config.api.create(values);
      currentPage = 1;
      toast(`${config.singular} saved.`);
      await load();
    }, config.submitLabel || "Save");
  };

  const openManage = async (row) => {
    if (config.onManage) {
      await config.onManage(row, load);
      return;
    }
    if (!config.editFields || !config.api.update || config.canEdit?.(row) === false) {
      const details = element("dl", { className: "record-details" });
      for (const [key, value] of Object.entries(row)) {
        details.append(
          element("dt", { text: key }),
          element("dd", { text: value === null || value === "" ? "—" : String(value) }),
        );
      }
      createModal(`Manage ${config.singular}`, details, async () => {}, "Close");
      return;
    }
    const contents = config.buildEditForm
      ? config.buildEditForm(row)
      : buildForm(config.editFields, row);
    await config.afterBuildEditForm?.(contents, row);
    createModal(`Manage ${config.singular}`, contents, async (formData, form) => {
      const values = readForm(form);
      if (config.onUpdate) await config.onUpdate(row, values, form);
      else await config.api.update(row.id, values);
      toast(`${config.singular} updated.`);
      await load();
    }, "Save changes");
  };

  const render = (elementRoot) => {
    root = elementRoot;
    disposed = false;
    const hashQuery = window.location.hash.split("?")[1] || "";
    currentQuery = new URLSearchParams(hashQuery).get("q") || "";
    currentStatus = "";
    currentPage = 1;
    activeFilters = {};
    const actions = [];
    if (config.print) actions.push(button("PDF", "panalBtn action-orange", () => window.print()));
    if (config.create !== false) actions.push(button(config.createLabel || `New ${config.singular}`, "panalBtn action-orange", openCreate));
    const wrapper = element("section", { className: "container" });
    wrapper.append(pageHeader(config.title, config.subtitle || "Manage records", actions));
    if (config.tabs) {
      const tabHost = element("div", { className: "panel orders-tabs" });
      const tablist = element("div", { className: "tabs", role: "tablist" });
      const renderTabs = (tabs) => {
        tablist.replaceChildren(...tabs.map((tab) => element("button", {
          type: "button",
          className: "tab-button",
          role: "tab",
          "aria-selected": tab.value === currentStatus,
          text: tab.label,
          onClick: (event) => {
            currentStatus = tab.value;
            currentPage = 1;
            tablist.querySelectorAll('[role="tab"]').forEach((item) => item.setAttribute("aria-selected", String(item === event.currentTarget)));
            load();
          },
        })));
      };
      renderTabs(config.tabs);
      if (config.loadTabs) {
        Promise.resolve().then(() => config.loadTabs()).then((tabs) => {
          if (disposed || !tablist.isConnected) return;
          renderTabs([config.tabs[0], ...tabs]);
        }).catch((error) => {
          if (disposed || !tablist.isConnected) return;
          toast(error instanceof Error ? error.message : "Could not load order statuses.", "error");
        });
      }
      tabHost.append(tablist);
      wrapper.append(tabHost);
    }
    const panel = element("section", { className: "panel" });
    const heading = element("div", { className: "table-header" }, [
      element("h2", { text: config.tableTitle || `Table of ${config.title}` }),
    ]);
    if (config.search !== false) {
      const search = element("input", {
        type: "search",
        className: "search-input",
        placeholder: config.searchPlaceholder || "Search",
        "aria-label": config.searchPlaceholder || "Search records",
        value: currentQuery,
      });
      search.addEventListener("input", () => {
        currentQuery = search.value;
        currentPage = 1;
        window.clearTimeout(filterTimer);
        filterTimer = window.setTimeout(load, 250);
      });
      heading.append(search);
    }
    if (config.filters) {
      for (const filter of config.filters) {
        const select = element(filter.type === "date" ? "input" : "select", {
          className: "filter-select",
          "aria-label": filter.label,
          type: filter.type === "date" ? "date" : undefined,
        });
        if (filter.type !== "date") {
          select.append(element("option", { value: "", text: `All ${filter.label}` }));
          for (const value of filter.options || []) select.append(element("option", { value, text: value }));
        }
        if (filter.loadOptions) {
          select.disabled = true;
          Promise.resolve().then(() => filter.loadOptions()).then((options) => {
            if (disposed || !select.isConnected) return;
            for (const option of options) {
              const value = typeof option === "object" ? option.value : option;
              const label = typeof option === "object" ? option.label : option;
              select.append(element("option", { value, text: label }));
            }
            select.disabled = false;
          }).catch((error) => {
            if (disposed || !select.isConnected) return;
            toast(error instanceof Error ? error.message : `Could not load ${filter.label}.`, "error");
          });
        }
        select.addEventListener("change", () => {
          activeFilters[filter.key] = select.value;
          if (!select.value) delete activeFilters[filter.key];
          currentPage = 1;
          load();
        });
        heading.append(select);
      }
    }
    const tableHost = element("div", { className: "table-host" });
    const paginationHost = element("div", { className: "pagination-host" });
    panel.append(heading, tableHost, paginationHost);
    wrapper.append(panel);
    root.replaceChildren(wrapper);
    load();
  };

  const destroy = () => {
    disposed = true;
    requestSequence += 1;
    window.clearTimeout(filterTimer);
  };

  return { render, destroy };
}

export function buildForm(fields, initialValues = {}) {
  const form = element("div", { className: "modalForm" });
  for (const definition of fields) {
    if (definition.type === "section") {
      form.append(element("h3", { text: definition.label }));
    } else if (definition.type === "note") {
      form.append(element("p", { className: "full-width", text: definition.label }));
    } else {
      const value = initialValues[definition.name];
      const control = field(definition.label, definition.name, definition.type || "text", {
        required: definition.required,
        options: definition.options,
        placeholder: definition.placeholder,
        fullWidth: definition.fullWidth,
        step: definition.step,
        value: value === undefined ? definition.value : value,
        readOnly: definition.readOnly,
        min: definition.min,
        max: definition.max,
      });
      const input = control.querySelector(`[name="${definition.name}"]`);
      if (input && definition.type === "checkbox") input.checked = Boolean(value);
      else if (input && definition.type === "select" && value !== undefined) input.value = String(value ?? "");
      else if (input && value !== undefined && definition.type !== "select") input.value = String(value ?? "");
      form.append(control);
    }
  }
  return form;
}

export function moneyColumn(key, label) {
  return { key, label, format: (value) => money(value) };
}

