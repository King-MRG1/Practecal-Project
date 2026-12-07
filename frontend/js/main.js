import { element } from "./ui/dom.js";
import { icon } from "./ui/icons.js";
import { startRouter } from "./router.js";
import { authApi } from "./api/auth.api.js";
import { getCurrentUser, getToken } from "./api/authStore.js";
import { toast } from "./ui/toast.js";

const links = [
  { section: "Main", path: "/controlPanal", label: "Control Panel", icon: "dashboard" },
  { section: "Orders Management", path: "/orders", label: "Orders", icon: "orders" },
  { section: "User Management", path: "/employees", label: "Employees", icon: "people" },
  { section: "User Management", path: "/traders", label: "Traders", icon: "store" },
  { section: "User Management", path: "/deliveries", label: "Delivery Agents", icon: "truck" },
  { section: "System", path: "/cities", label: "Cities", icon: "city" },
  { section: "System", path: "/regions", label: "Regions & Pricing", icon: "map" },
  { section: "System", path: "/traderView", label: "Trader View", icon: "store" },
  { section: "System", path: "/settings", label: "Settings", icon: "settings" },
  { section: "System", path: "/permissions", label: "Permissions", icon: "permissions" },
  { section: "Finance", path: "/financialReport", label: "Financial Reports", icon: "finance" },
];

function createShell(root) {
  const app = element("div", { className: "app" });
  const header = element("header", { className: "app-header-area" });
  const profileName = element("h4", { className: "header-profile-name" });
  const profileRole = element("h6", { className: "header-profile-role" });
  const profileAvatar = element("h6", { className: "header-avatar" });
  const search = element("input", { type: "search", className: "search-input", placeholder: "Search orders", "aria-label": "Search orders" });
  search.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && search.value.trim()) {
      window.location.hash = `#/orders?q=${encodeURIComponent(search.value.trim())}`;
    }
  });
  header.append(
    element("div", { className: "header-search-area" }, [
      element("span", { text: "Dashboard" }),
      icon("search"),
      search,
    ]),
    element("div", { className: "header-actions" }, [
      element("button", { className: "header-button", type: "button", "aria-label": "Notifications" }, [icon("bell")]),
      element("div", { className: "header-profile" }, [
        profileAvatar,
        element("div", {}, [
          profileName,
          profileRole,
        ]),
      ]),
    ]),
  );
  const nav = element("aside", { className: "nav" });
  nav.append(element("div", { className: "nav-header" }, [
    element("div", { className: "nav-logo", text: "AR" }),
    element("h2", { className: "nav-brand", text: "AL-ARABI" }),
    element("p", { className: "nav-subtitle", text: "Shipment System" }),
    element("button", {
      className: "menu",
      type: "button",
      "aria-label": "Toggle navigation",
      onClick: () => nav.querySelector(".nav-menu-box").classList.toggle("is-open"),
    }, [icon("menu")]),
  ]));
  const menu = element("nav", { className: "nav-menu-box", "aria-label": "Main navigation" });
  let currentSection = "";
  links.forEach((item) => {
    if (item.section !== currentSection) {
      currentSection = item.section;
      menu.append(element("h3", { className: "nav-section-title", text: currentSection }));
    }
    menu.append(element("div", {}, [
      element("a", { className: "nav-item", href: `#${item.path}`, "data-route": item.path }, [
        icon(item.icon),
        element("span", { text: item.label }),
      ]),
    ]));
  });
  const roleSelect = element("select", { className: "nav-select", disabled: true, "aria-label": "Account Type" });
  const logoutButton = element("button", {
    className: "logout",
    type: "button",
    text: "Log Out",
    onClick: async () => {
      logoutButton.disabled = true;
      try {
        await authApi.logout();
      } catch (error) {
        toast(error instanceof Error ? error.message : "Could not log out cleanly.", "error");
      } finally {
        logoutButton.disabled = false;
      }
    },
  });
  const footer = element("div", { className: "nav-footer" }, [
    element("h4", { text: "Account Type" }),
    roleSelect,
    logoutButton,
  ]);
  nav.append(menu, footer);
  const content = element("main", { className: "app-body-area", id: "page-content" });
  app.append(nav, header, content);
  root.replaceChildren(app);
  const updateUser = (user) => {
    app.classList.toggle("is-unauthenticated", !user);
    const role = user?.role || "";
    roleSelect.replaceChildren(element("option", { value: role, text: role || "Signed out" }));
    profileName.textContent = user?.name || user?.email || "";
    profileRole.textContent = role;
    profileAvatar.textContent = (user?.name || user?.email || role).charAt(0).toUpperCase();
    logoutButton.disabled = !user;
  };
  updateUser(null);
  return { app, content, nav, updateUser };
}

const appRoot = document.getElementById("app");
if (!appRoot) throw new Error("Missing #app mount point.");
const shell = createShell(appRoot);
window.addEventListener("authchange", () => shell.updateUser(getCurrentUser()));

let routerStarted = false;
function startApp() {
  if (routerStarted) return;
  routerStarted = true;
  startRouter(shell.content, (path) => {
    shell.nav.querySelectorAll("[data-route]").forEach((link) => {
      const active = link.getAttribute("data-route") === path;
      link.classList.toggle("active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }, getCurrentUser);
}

async function initialize() {
  shell.content.replaceChildren(element("div", { className: "loading-state", role: "status", text: "Checking session…" }));
  try {
    await authApi.restoreSession();
    shell.updateUser(getCurrentUser());
    startApp();
  } catch (error) {
    if (!getToken()) {
      shell.updateUser(null);
      startApp();
      return;
    }
    const retry = element("button", {
      type: "button",
      className: "panalBtn action-white",
      text: "Try again",
      onClick: initialize,
    });
    shell.content.replaceChildren(element("div", { className: "error-state", role: "alert" }, [
      element("p", { text: error instanceof Error ? error.message : "Could not verify the session." }),
      retry,
    ]));
  }
}

initialize();
