import { runBash } from "./run-bash.mjs";

export function runMonitor(root, config) {
  const command = config.production.monitor_command;
  if (!command) return { ok: true, reason: "no monitor command" };
  const ran = runBash(root, command);
  if (ran.status === 0) return { ok: true };
  return { ok: false, reason: "ROLLBACK REQUIRED" };
}
