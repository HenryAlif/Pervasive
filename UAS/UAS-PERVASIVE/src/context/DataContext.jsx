import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import { applyDerivedStatus } from "../utils/evaluate.js";

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const [rawEquipment, setEquipment] = useState([]);
  // Pump status is derived from its readings (rules R-01..R-05). Writes still go to raw data.
  const equipment = useMemo(() => applyDerivedStatus(rawEquipment), [rawEquipment]);
  const [alarms, setAlarms] = useState([]);
  const [users, setUsers] = useState([]);
  const [settings, setSettings] = useState({ companyName: "MAJU TEKNIK" });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.list("equipment"), api.list("alarms"), api.list("users"), api.getSettings()])
      .then(([equipmentData, alarmsData, usersData, settingsData]) => {
        setEquipment(equipmentData);
        setAlarms(alarmsData);
        setUsers(usersData);
        setSettings(settingsData);
      })
      .finally(() => setLoading(false));
  }, []);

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
