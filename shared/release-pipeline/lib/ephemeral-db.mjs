import { runArgv } from "./run-bash.mjs";

export function startEphemeral(root, image, name = CONTAINER) {
  if (!image) return { ok: false, reason: "ephemeral_image is empty" };
  removeEphemeral(root, name);
  const ran = runArgv(root, dockerRun(image, name));
  if (ran.status !== 0) {
    return { ok: false, reason: (ran.stderr || "docker run failed").trim() };
  }
  return { ok: true, name, host: "localhost", port: PORT };
}

export function stopEphemeral(root, name = CONTAINER) {
  return removeEphemeral(root, name);
}

function removeEphemeral(root, name) {
  runArgv(root, ["docker", "rm", "-f", name]);
  return { ok: true, name };
}

function dockerRun(image, name) {
  return [
    "docker",
    "run",
    "-d",
    "--name",
    name,
    "-e",
    "POSTGRES_HOST_AUTH_METHOD=trust",
    "-p",
    `${PORT}:5432`,
    image,
  ];
}

const CONTAINER = "release-pipeline-ephemeral";
const PORT = "55432";
