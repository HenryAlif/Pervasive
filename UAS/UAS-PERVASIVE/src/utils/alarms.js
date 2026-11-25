// Selection rules for the dashboard "Recent Alarms" panel.
// An alarm is shown when it happened today (local date), is still unresolved
// (not acknowledged), and is listed newest first.

export const DASHBOARD_ALARM_LIMIT = 5;

/** True when an ISO timestamp falls on the same local calendar day as `now`. */
export function isSameLocalDay(iso, now) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

/**
 * Returns the alarms to show on the dashboard.
 * items: up to `limit` alarms, newest first.
 * hiddenCount: how many more qualifying alarms did not fit.
 */
export function selectDashboardAlarms(alarms, now, limit = DASHBOARD_ALARM_LIMIT) {
  const qualifying = (alarms ?? [])
    .filter((alarm) => alarm.acknowledged === false && isSameLocalDay(alarm.timestamp, now))
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  return {
    items: qualifying.slice(0, limit),
    hiddenCount: Math.max(qualifying.length - limit, 0),
  };
}

/** Clock-only label for the panel (alarms shown are always from today). */
export function formatClock(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
}

/**
 * Alarm history for one machine: newest first by timestamp (not array order),
 * including acknowledged alarms, capped at `limit`. Invalid timestamps sort last.
 */
export function selectMachineAlarms(alarms, machineId, limit = 3) {
  const time = (alarm) => {
    const t = new Date(alarm.timestamp).getTime();
    return Number.isNaN(t) ? -Infinity : t;
  };
  return (alarms ?? [])
    .filter((alarm) => alarm.machineId === machineId)
    .sort((a, b) => time(b) - time(a))
    .slice(0, limit);
}
