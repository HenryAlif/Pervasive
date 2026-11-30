import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import { applyDerivedStatus } from "../utils/evaluate.js";
import { useAuth } from "./AuthContext.jsx";

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const [rawEquipment, setEquipment] = useState([]);
  // Pump status is derived from its readings (rules R-01..R-05). Writes still go to raw data.
  const equipment = useMemo(() => applyDerivedStatus(rawEquipment), [rawEquipment]);
  const [alarms, setAlarms] = useState([]);
  const [users, setUsers] = useState([]);
  const [settings, setSettings] = useState({ companyName: "MAJU TEKNIK" });
  const [loading, setLoading] = useState(true);

  // Accounts are only readable by Management (the server enforces this). Other roles load the
  // monitoring data alone; a rejected request for accounts must not block the rest.
  const { user, can } = useAuth();
  const canSeeAccounts = can("manage_accounts");

  useEffect(() => {
    const tasks = [api.list("equipment"), api.list("alarms"), api.getSettings()];
    const accounts = canSeeAccounts ? api.list("users") : Promise.resolve([]);
    Promise.all([...tasks, accounts])
      .then(([equipmentData, alarmsData, settingsData, usersData]) => {
        setEquipment(equipmentData);
        setAlarms(alarmsData);
        setSettings(settingsData);
        setUsers(usersData);
      })
      .catch(() => { /* keep whatever is already loaded; a 401 signs the user out */ })
      .finally(() => setLoading(false));
  }, [canSeeAccounts]);

  // Live view: re-read equipment and alarms every 2 seconds while the tab is visible, so a
  // change made in another session or tab shows up here. Stops when the tab is hidden.
  useEffect(() => {
    if (!user) return undefined;
    let timer = null;
    const tick = () => { if (!document.hidden) refreshLive(); };
    timer = setInterval(tick, 2000);
    const onVisible = () => { if (!document.hidden) tick(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function createEquipment(record) {
    const created = await api.create("equipment", record);
    setEquipment((list) => [...list, created]);
    return created;
  }

  async function updateEquipment(id, patch) {
    const updated = await api.update("equipment", id, patch);
    setEquipment((list) => list.map((item) => (item.id === id ? updated : item)));
    return updated;
  }

  async function deleteEquipment(id) {
    await api.remove("equipment", id);
    setEquipment((list) => list.filter((item) => item.id !== id));
  }

  async function createAlarm(record) {
    const created = await api.create("alarms", record);
    setAlarms((list) => [...list, created]);
    return created;
  }

  async function updateAlarm(id, patch) {
    const updated = await api.update("alarms", id, patch);
    setAlarms((list) => list.map((item) => (item.id === id ? updated : item)));
    return updated;
  }

  async function deleteAlarm(id) {
    await api.remove("alarms", id);
    setAlarms((list) => list.filter((item) => item.id !== id));
  }

  async function createUser(record) {
    const created = await api.create("users", record);
    setUsers((list) => [...list, created]);
    return created;
  }

  async function updateUser(technicianId, patch) {
    const updated = await api.update("users", technicianId, patch);
    setUsers((list) => list.map((item) => (item.technicianId === technicianId ? updated : item)));
    return updated;
  }

  async function deleteUser(technicianId) {
    await api.remove("users", technicianId);
    setUsers((list) => list.filter((item) => item.technicianId !== technicianId));
  }

  // Equipment and alarms only: this is what the live views need every two seconds.
  async function refreshLive() {
    try {
      const [equipmentData, alarmsData] = await Promise.all([api.list("equipment"), api.list("alarms")]);
      setEquipment(equipmentData);
      setAlarms(alarmsData);
    } catch { /* a 401 is handled by the API client */ }
  }

  // Re-reads equipment and alarms from the server (used after Functional Test writes).
  async function refresh() {
    const [equipmentData, alarmsData] = await Promise.all([api.list("equipment"), api.list("alarms")]);
    setEquipment(equipmentData);
    setAlarms(alarmsData);
  }

  async function updateSettings(patch) {
    const updated = await api.updateSettings(patch);
    setSettings(updated);
    return updated;
  }

  return (
    <DataContext.Provider
      value={{
        equipment,
        alarms,
        users,
        settings,
        loading,
        createEquipment,
        updateEquipment,
        deleteEquipment,
        createAlarm,
        updateAlarm,
        deleteAlarm,
        createUser,
        updateUser,
        deleteUser,
        updateSettings,
        refresh,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  return useContext(DataContext);
}
