// Client for the /api routes. Every request except login carries the session token.
// The token lives in sessionStorage (this tab only) unless "Remember Me" was ticked, in which
// case it lives in localStorage (survives closing the browser). Two tabs can therefore hold
// two different accounts at the same time.

const TOKEN_KEY = "pervasive.token";

export const session = {
  get() {
    return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
  },
  set(token, remember) {
    session.clear();
    (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
  },
  clear() {
    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);
  },
};

// Set by AuthProvider. Called when the server says the session is no longer valid.
let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

async function request(method, path, body) {
  const token = session.get();
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);

  if (res.status === 401 && path !== "/login") {
    onUnauthorized();
  }
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  login: (technicianId, password) => request("POST", "/login", { technicianId, password }),
  me: () => request("GET", "/me"),
  list: (collection) => request("GET", `/${collection}`),
  create: (collection, record) => request("POST", `/${collection}`, record),
  update: (collection, id, patch) => request("PATCH", `/${collection}/${id}`, patch),
  remove: (collection, id) => request("DELETE", `/${collection}/${id}`),
  getSettings: () => request("GET", "/settings"),
  updateSettings: (patch) => request("PATCH", "/settings", patch),
  functionalTestStep: (key, value) => request("POST", "/functional-test/step", { key, value }),
  functionalTestReset: () => request("POST", "/functional-test/reset"),
  functionalTestState: () => request("GET", "/functional-test/state"),
  deviceLinkState: () => request("GET", "/device-link/state"),
  deviceLinkPorts: () => request("GET", "/device-link/ports"),
  deviceLinkLog: (channel) => request("GET", `/device-link/log?channel=${channel}`),
  serialConnect: (path, baudRate) => request("POST", "/device-link/serial/connect", { path, baudRate }),
  serialDisconnect: () => request("POST", "/device-link/serial/disconnect"),
  setMqtt: (enabled, url) => request("PATCH", "/device-link/mqtt", { enabled, url }),
  setIngest: (enabled) => request("PATCH", "/device-link/ingest", { enabled }),
};
