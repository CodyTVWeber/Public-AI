import { MONITOR_REVERT_LABEL } from "./config.mjs";

export function isMonitorRevertBlocked(payload) {
  const labels = Array.isArray(payload?.labels) ? payload.labels.map(String) : [];
  if (labels.includes(MONITOR_REVERT_LABEL)) {
    return {
      eligible: false,
      reason: `${MONITOR_REVERT_LABEL} label: never auto-merge`,
    };
  }
  return null;
}
