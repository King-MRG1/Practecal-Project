import { API_BASE_URL } from "../config.js";
import { clearSession, getToken } from "./authStore.js";

export class ApiError extends Error {
  constructor(message, status = 0, details = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

function redirectToLogin() {
  if (window.location.hash !== "#/login") window.location.hash = "#/login";
}

function errorMessage(error) {
  if (typeof error === "string") return error;
  if (error && typeof error.message === "string") return error.message;
  return "The server could not complete the request.";
}

export function queryString(values = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, String(item));
    } else {
      params.set(key, String(value));
    }
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

export async function request(path, options = {}) {
  const { method = "GET", body, headers = {}, signal, authenticated = true } = options;
  const requestHeaders = new Headers({ Accept: "application/json", ...headers });
  const token = authenticated ? getToken() : null;
  if (token) requestHeaders.set("Authorization", `Bearer ${token}`);
  if (body !== undefined) requestHeaders.set("Content-Type", "application/json");

  let response;
  try {
    response = await fetch(`${API_BASE_URL.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new ApiError(`Could not connect to the API at ${API_BASE_URL}.`);
  }

  let payload = null;
  let invalidJson = false;
  if (response.status !== 204) {
    try {
      payload = await response.json();
    } catch {
      invalidJson = true;
    }
  }

  if (response.status === 401) {
    clearSession();
    redirectToLogin();
    throw new ApiError(payload?.error ? errorMessage(payload.error) : "Your session has expired. Please sign in again.", 401, payload?.error);
  }
  if (invalidJson) throw new ApiError("The server returned an invalid JSON response.", response.status);
  if (!response.ok || (payload && payload.success === false)) {
    throw new ApiError(
      errorMessage(payload?.error) || `The request failed with status ${response.status}.`,
      response.status,
      payload?.error,
    );
  }
  if (response.status === 204) return null;
  if (!payload || payload.success !== true || !Object.hasOwn(payload, "data")) {
    throw new ApiError("The server response did not match the expected API format.", response.status);
  }
  return payload.data;
}
