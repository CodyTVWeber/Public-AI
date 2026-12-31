import { spawnSync } from "node:child_process";

export function runBash(root, command, env = process.env) {
  return spawnSync("bash", ["-lc", command], {
    cwd: root,
    encoding: "utf8",
    env,
  });
}

export function runArgv(root, argv, env = process.env) {
  return spawnSync(argv[0], argv.slice(1), {
    cwd: root,
    encoding: "utf8",
    env,
  });
}
