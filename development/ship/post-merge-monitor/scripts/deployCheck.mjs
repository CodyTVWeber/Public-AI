import { runCommand } from "./runCommand.mjs";

export async function runDeployCheck(input) {
  const command = String(input?.command || "").trim();
  if (!command) throw new Error("DEPLOY_CHECK_COMMAND is required");
  const result = await (input.runCommand || runCommand)({
    command,
    cwd: input.cwd,
    env: input.env,
    spawnImpl: input.spawnImpl,
  });
  if (result.exitCode !== 0) {
    throw new Error(deployFailureDetail(result));
  }
  return parseDeployCheckOutput(result.stdout);
}

export function parseDeployCheckOutput(stdout) {
  const text = String(stdout || "").trim();
  if (!text) return { ok: true, url: "", detail: "deploy check passed" };
  const json = tryParseJson(text);
  if (json) return fromDeployJson(json);
  return fromDeployText(text);
}

function fromDeployJson(json) {
  if (json.ok === false) {
    throw new Error(String(json.detail || json.reason || "deploy check reported ok:false"));
  }
  const url = String(json.url || "").trim();
  return {
    ok: true,
    url,
    detail: String(json.detail || url || "deploy check passed"),
  };
}

function fromDeployText(text) {
  const line = lastNonEmptyLine(text);
  const url = line.startsWith("http://") || line.startsWith("https://") ? line : "";
  return { ok: true, url, detail: line || "deploy check passed" };
}

function deployFailureDetail(result) {
  const err = String(result.stderr || "").trim();
  const out = String(result.stdout || "").trim();
  return err || out || `deploy check exited ${result.exitCode}`;
}

function tryParseJson(text) {
  const candidate = extractJsonObject(text);
  if (!candidate) return null;
  try {
    return JSON.parse(candidate);
  } catch {
    return null;
  }
}

function extractJsonObject(text) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  return text.slice(start, end + 1);
}

function lastNonEmptyLine(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return lines[lines.length - 1] || "";
}
