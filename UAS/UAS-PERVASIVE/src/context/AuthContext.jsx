import { createContext, useContext, useEffect, useState } from "react";
import { api, session, setUnauthorizedHandler } from "../api.js";

const AuthContext = createContext(null);
const USER_KEY = "pervasive.user";

// The user object is kept for display only (name, role, zone). Permissions are enforced by
// the server from the signed token, so editing this object in the browser changes nothing
// the server will accept.
function readStoredUser() {
  const raw = sessionStorage.getItem(USER_KEY) || localStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (session.get() ? readStoredUser() : null));
  // Permissions as the server reports them for the signed-in account (never computed in the browser).
  const [grants, setGrants] = useState(() => new Set());
  // True until the stored session has been confirmed with the server. Route guards wait for it,
  // otherwise a reload would look like "no permissions" and bounce the user to the dashboard.
  const [ready, setReady] = useState(() => !session.get());

  function signOutLocally() {
    setGrants(new Set());
    session.clear();
    sessionStorage.removeItem(USER_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }

  useEffect(() => {
    setUnauthorizedHandler(signOutLocally);
    // Confirm the stored session still works (it may have expired or the account may be gone).
    if (session.get()) {
      api.me().then((fresh) => {
        const { permissions, ...display } = fresh;
        setUser(display);
        setGrants(new Set(permissions ?? []));
      }).catch(() => signOutLocally()).finally(() => setReady(true));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function login(technicianId, password, remember = false) {
    const { token, user: loggedIn } = await api.login(technicianId, password);
    session.set(token, remember);
    const store = remember ? localStorage : sessionStorage;
    store.setItem(USER_KEY, JSON.stringify(loggedIn));
    setUser(loggedIn);
    // Load this account's permissions from the server straight away.
    const fresh = await api.me();
    setGrants(new Set(fresh.permissions ?? []));
    return loggedIn;
  }

  function logout() {
    signOutLocally();
  }

  const can = (permission) => grants.has(permission);
  return <AuthContext.Provider value={{ user, login, logout, can, ready }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
