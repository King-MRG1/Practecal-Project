import { element } from "./dom.js";

export function dataTable(columns, rows, actions = [], actionHeader = "Permissions") {
  const wrapper = element("div", { className: "table-section" });
  if (!rows.length) {
    wrapper.append(element("div", { className: "empty-state", text: "No records found." }));
    return wrapper;
  }
  const table = element("table", { className: "data-table" });
  const head = element("thead");
  const headerRow = element("tr");
  for (const column of columns) headerRow.append(element("th", { scope: "col", text: column.label }));
  if (actions.length) headerRow.append(element("th", { scope: "col", text: actionHeader }));
  head.append(headerRow);
  const body = element("tbody");
  for (const row of rows) {
    const tr = element("tr");
    for (const column of columns) {
      const raw = row[column.key];
      const text = column.format ? column.format(raw, row) : (raw ?? "—");
      tr.append(element("td", { text: String(text) }));
    }
    if (actions.length) {
      const cell = element("td");
      for (const action of actions) {
        const actionButton = element("button", {
          type: "button",
          className: "table-action-button",
          text: action.label,
          disabled: action.inert === true,
          title: action.inert ? "This action is not enabled yet." : "",
          onClick: action.inert ? undefined : () => action.onClick(row),
        });
        cell.append(actionButton);
      }
      tr.append(cell);
    }
    body.append(tr);
  }
  table.append(head, body);
  wrapper.append(table);
  return wrapper;
}
