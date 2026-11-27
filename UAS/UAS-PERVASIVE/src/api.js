async function request(method, path, body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  login: (technicianId, password) => request("POST", "/login", { technicianId, password }),
  list: (collection) => request("GET", `/${collection}`),
  create: (collection, record) => request("POST", `/${collection}`, record),
  update: (collection, id, patch) => request("PATCH", `/${collection}/${id}`, patch),
  remove: (collection, id) => request("DELETE", `/${collection}/${id}`),
  getSettings: () => request("GET", "/settings"),
  updateSettings: (patch) => request("PATCH", "/settings", patch),
};

// Functional Test: the server checks the caller's role from this header.
async function requestAs(technicianId, method, path, body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: { "Content-Type": "application/json", "X-Technician-Id": technicianId },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}

export const functionalTestStep = (technicianId, key, value) =>
  requestAs(technicianId, "POST", "/functional-test/step", { key, value });
export const functionalTestReset = (technicianId) =>
  requestAs(technicianId, "POST", "/functional-test/reset");

