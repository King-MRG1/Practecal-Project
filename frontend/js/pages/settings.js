import { settingsApi } from "../api/settings.api.js";
import { createModal } from "../ui/modal.js";
import { element, field, pageHeader, button } from "../ui/dom.js";
import { toast } from "../ui/toast.js";

let disposed = false;

export async function render(root) {
  disposed = false;
  const wrapper = element("section", { className: "container" });
  wrapper.append(pageHeader("Settings", "Review proposed system settings"));
  const content = element("section", { className: "panel settings-panel" });
  content.className = "panel settings-panel";
  content.append(element("div", { className: "loading-state", role: "status", text: "Loading settings…" }));
  wrapper.append(content);
  root.replaceChildren(wrapper);
  try {
    const result = await settingsApi.list({ page: 1, limit: 50 });
    if (disposed) return;
    content.className = "settings-panel";
    content.replaceChildren(...result.items.map((item) => element("article", { className: "setting-card" }, [
      element("h2", { text: item.title }),
      element("p", { text: item.description }),
      button("Manage", "panalBtn action-orange", () => {
        manageSetting(root, item).catch((error) => toast(error instanceof Error ? error.message : "Could not open this setting.", "error"));
      }),
    ])));
  } catch (error) {
    if (disposed) return;
    content.className = "panel error-state";
    content.textContent = error instanceof Error ? error.message : "Could not load settings.";
  }
}

async function manageSetting(root, item) {
  const setting = await settingsApi.show(item.keyName);
  const contents = element("div", { className: "modalForm" });
  let isPercentageGroup = false;
  if (Array.isArray(setting.settingValue)) {
    contents.append(element("p", { className: "full-width", text: "Enter one option per line." }));
    const options = field("Options", "settingValue", "textarea", { fullWidth: true });
    options.querySelector("textarea").value = setting.settingValue.join("\n");
    contents.append(options);
  } else if (setting.settingValue && typeof setting.settingValue === "object") {
    isPercentageGroup = true;
    for (const [key, label] of [["companyPercent", "Company percentage"], ["deliveryPercent", "Delivery percentage"]]) {
      const input = field(label, key, "number", { required: true, min: 0, max: 100, step: "0.01" });
      input.querySelector("input").value = String(setting.settingValue[key] ?? "");
      contents.append(input);
    }
  } else {
    throw new Error(`Setting ${item.keyName} has an unsupported value.`);
  }
  createModal(`Manage ${setting.title}`, contents, async (data) => {
    let value;
    if (isPercentageGroup) {
      value = {
        companyPercent: Number(data.get("companyPercent")),
        deliveryPercent: Number(data.get("deliveryPercent")),
      };
    } else {
      value = String(data.get("settingValue") || "").split(/\r?\n/).map((option) => option.trim()).filter(Boolean);
    }
    await settingsApi.update(item.keyName, value);
    toast(`${setting.title} updated.`);
    await render(root);
  }, "Save changes");
}

export function destroy() {
  disposed = true;
}
