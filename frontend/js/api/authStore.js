const TOKEN_KEY = "shipment.authToken";

let currentUser = null;

export function getToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function getCurrentUser() {
  return currentUser;
}

export function setSession(token, user) {
  sessionStorage.setItem(TOKEN_KEY, token);
  currentUser = user;
  window.dispatchEvent(new Event("authchange"));
}

export function clearSession() {
  sessionStorage.removeItem(TOKEN_KEY);
  currentUser = null;
  window.dispatchEvent(new Event("authchange"));
}
