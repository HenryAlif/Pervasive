// Who may do what. Shared by the server (enforcement) and the UI (showing controls).
// Enforcement always happens on the server; the UI only hides what the server would refuse.
//
// Roles match the three stakeholders in DESC 1.2:
//   Plant Operator                       responds to alarms
//   Maintenance / Reliability Engineer   configures and analyses
//   Management                           oversees and manages accounts

export const ROLES = Object.freeze({
  OPERATOR: "Plant Operator",
  ENGINEER: "Maintenance / Reliability Engineer",
  MANAGEMENT: "Management",
});

export const PERMISSIONS = Object.freeze({
  VIEW_MONITORING: "view_monitoring",   // Dashboard, Equipment, Detail, Trends, Alarms (read)
  ACKNOWLEDGE_ALARM: "acknowledge_alarm",
  MANAGE_ALARMS: "manage_alarms",       // create or delete alarms by hand
  MANAGE_EQUIPMENT: "manage_equipment", // add, edit, delete machines
  FUNCTIONAL_TEST: "functional_test",
  DEVICE_LINK: "device_link",           // COM port and MQTT configuration
  MANAGE_ACCOUNTS: "manage_accounts",   // create, edit, delete accounts; company name
  VIEW_OWN_PROFILE: "view_own_profile",
});

const GRANTS = {
  [ROLES.OPERATOR]: [
    PERMISSIONS.VIEW_MONITORING, PERMISSIONS.ACKNOWLEDGE_ALARM, PERMISSIONS.VIEW_OWN_PROFILE,
  ],
  [ROLES.ENGINEER]: [
    PERMISSIONS.VIEW_MONITORING, PERMISSIONS.ACKNOWLEDGE_ALARM, PERMISSIONS.MANAGE_ALARMS,
    PERMISSIONS.MANAGE_EQUIPMENT, PERMISSIONS.FUNCTIONAL_TEST, PERMISSIONS.DEVICE_LINK,
    PERMISSIONS.VIEW_OWN_PROFILE,
  ],
  [ROLES.MANAGEMENT]: [
    PERMISSIONS.VIEW_MONITORING, PERMISSIONS.FUNCTIONAL_TEST, PERMISSIONS.DEVICE_LINK,
    PERMISSIONS.MANAGE_ACCOUNTS, PERMISSIONS.VIEW_OWN_PROFILE,
  ],
};

export function can(role, permission) {
  return Array.isArray(GRANTS[role]) && GRANTS[role].includes(permission);
}

export function listPermissions(role) {
  return GRANTS[role] ? [...GRANTS[role]] : [];
}
