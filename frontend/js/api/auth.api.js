import { request } from "./http.js";
import { clearSession, getToken, setSession } from "./authStore.js";

function normalizeUser(value) {
  const role = typeof value?.role === "string" ? value.role : value?.role?.name;
  if (!value || typeof value !== "object" || !role) {
    throw new Error("The authentication response did not include a user role.");
  }
  return { ...value, name: value.name || value.fullName || value.email || "", role };
}

export const authApi = {
  async login(credentials) {
    const result = await request("/auth/login", {
      method: "POST",
      body: credentials,
      authenticated: false,
    });
    if (!result?.token) throw new Error("The login response did not include an access token.");
    const user = normalizeUser(result.user);
    setSession(result.token, user);
    return user;
  },

  async restoreSession() {
    const token = getToken();
    if (!token) {
      clearSession();
      return null;
    }
    const result = await request("/auth/me");
    const user = normalizeUser(result?.user || result);
    setSession(token, user);
    return user;
  },

  async logout() {
    try {
      await request("/auth/logout", { method: "POST" });
    } finally {
      clearSession();
      if (window.location.hash !== "#/login") window.location.hash = "#/login";
    }
  },
};
