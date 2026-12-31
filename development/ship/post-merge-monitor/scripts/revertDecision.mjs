import { MONITOR_REVERT_LABEL } from "./config.mjs";

export function shouldOpenRevertPr(input) {
  if (!input?.monitorFailed) {
    return { open: false, reason: "monitor passed" };
  }
  if (!input?.sha) {
    return { open: false, reason: "missing sha for revert" };
  }
  if (input.alreadyOpen) {
    return { open: false, reason: "monitor-revert PR already open for this sha" };
  }
  return {
    open: true,
    reason: "monitor failed; open labeled revert PR",
    label: MONITOR_REVERT_LABEL,
  };
}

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
