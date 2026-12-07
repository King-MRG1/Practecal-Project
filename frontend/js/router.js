const routes = {
  "/login": () => import("./pages/login.js"),
  "/controlPanal": () => import("./pages/controlPanal.js"),
  "/orders": () => import("./pages/orders.js"),
  "/traders": () => import("./pages/traders.js"),
  "/deliveries": () => import("./pages/deliveries.js"),
  "/employees": () => import("./pages/employees.js"),
  "/cities": () => import("./pages/cities.js"),
  "/regions": () => import("./pages/regions.js"),
  "/traderView": () => import("./pages/traderView.js"),
  "/settings": () => import("./pages/settings.js"),
  "/permissions": () => import("./pages/permissions.js"),
  "/financialReport": () => import("./pages/financialReport.js"),
};

let activePage;
let navigationSequence = 0;

function currentPath() {
  const hash = window.location.hash.slice(1) || "/controlPanal";
  return hash.split("?")[0] || "/controlPanal";
}

export function startRouter(content, onRouteChange, getCurrentUser) {
  const navigate = async () => {
    const sequence = ++navigationSequence;
    const path = currentPath();
    if (path !== "/login" && !getCurrentUser()) {
      window.location.hash = "#/login";
      return;
    }
    if (path === "/login" && getCurrentUser()) {
      window.location.hash = "#/controlPanal";
      return;
    }
    const loader = routes[path];
    if (!loader) {
      window.location.hash = "#/controlPanal";
      return;
    }
    activePage?.destroy?.();
    activePage = undefined;
    onRouteChange(path);
    content.replaceChildren(document.createElement("div"));
    content.firstElementChild.className = "loading-state";
    content.firstElementChild.textContent = "Loading page…";
    try {
      const page = await loader();
      if (sequence !== navigationSequence) return;
      activePage = page;
      await page.render(content);
    } catch (error) {
      if (sequence !== navigationSequence) return;
      const message = error instanceof Error ? error.message : "Could not load this page.";
      content.replaceChildren(Object.assign(document.createElement("div"), {
        className: "error-state",
        role: "alert",
        textContent: message,
      }));
    }
  };
  window.addEventListener("hashchange", navigate);
  if (!window.location.hash) window.location.hash = "#/controlPanal";
  else navigate();
  return () => {
    window.removeEventListener("hashchange", navigate);
    activePage?.destroy?.();
    navigationSequence += 1;
  };
}
