#!/usr/bin/env node
import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { installCommand, runInstall } from "./public-ai-gate-install.mjs";
import { recordRead } from "./public-ai-gate-read.mjs";
import { classify, isReadTool, isShellTool, pathFrom, shellReads } from "./public-ai-gate-shell.mjs";
import { contextOf, ignoreError, installed, missingReads, note } from "./public-ai-gate-state.mjs";

export { installCommand };

function main() {
  const event = parseEvent(readFileSync(0, "utf8"));
  finish(decide(contextOf(event), event));
}

function decide(ctx, event) {
  const call = callOf(event);
  if (call.name === "beforereadfile") return track(ctx, { path: event.file_path, how: "beforeReadFile" });
  if (isReadTool(call.tool)) return trackTool(ctx, call);
  if (isPost(call.name)) return trackShell(ctx, call);
  const change = classify(event, call);
  if (!change.modifying) return allow();
  return gate(ctx, change.what);
}

function track(ctx, read) {
  recordRead(ctx, read);
  return allow();
}

function trackTool(ctx, call) {
  if (isPost(call.name) || call.name === "pretooluse" || call.name === "pre_tool_use") {
    recordRead(ctx, { path: pathFrom(call.input), how: "tool " + call.tool });
  }
  return allow();
}

function trackShell(ctx, call) {
  if (isShellTool(call.tool)) recordShell(ctx, call);
  return allow();
}

function recordShell(ctx, call) {
  for (const filePath of shellReads(call.input.command)) recordRead(ctx, { path: filePath, how: "postToolUse shell" });
}

function gate(ctx, what) {
  if (!installed(ctx.root)) return afterInstall(ctx, what);
  return afterReads(ctx, what);
}

function afterInstall(ctx, what) {
  const result = runInstall(ctx);
  if (!result.ok) return denyInstall(ctx, { what, detail: result.note });
  return noted(ctx, { line: "deny " + what + " (installed now, reads pending)", result: deny(installedMessage()) });
}

function denyInstall(ctx, failure) {
  return noted(ctx, { line: "deny " + failure.what + " (install failed)", result: deny(failMessage(ctx, failure.detail)) });
}

function afterReads(ctx, what) {
  const missing = missingReads(ctx);
  if (!missing.length) return noted(ctx, { line: "allow " + what, result: allow() });
  const line = "deny " + what + " (unread: " + missing.join(", ") + ")";
  return noted(ctx, { line, result: deny(unreadMessage(ctx, missing)) });
}

function finish(result) {
  process.stdout.write(JSON.stringify(result.body) + "\n");
  process.exit(result.code);
}

function allow() {
  return { code: 0, body: { permission: "allow", decision: "allow" } };
}

function deny(message) {
  return { code: 2, body: denyBody(message) };
}

function denyBody(message) {
  return { permission: "deny", decision: "deny", reason: message, agent_message: message, user_message: message };
}

function noted(ctx, outcome) {
  note(ctx, outcome.line);
  return outcome.result;
}

function callOf(event) {
  return { name: eventName(event), tool: String(event.tool_name ?? event.toolName ?? ""), input: inputOf(event) };
}

function eventName(event) {
  return String(event.hook_event_name || event.hookEventName || "").toLowerCase();
}

function isPost(name) {
  return name === "posttooluse" || name === "post_tool_use";
}

function inputOf(event) {
  const raw = event.tool_input ?? event.toolInput ?? {};
  return raw && typeof raw === "object" ? raw : {};
}

function parseEvent(raw) {
  try {
    return objectEvent(JSON.parse(raw || "{}"));
  } catch (err) {
    return emptyEvent(err);
  }
}

function emptyEvent(_err) {
  return {};
}

function objectEvent(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function failMessage(ctx, detail) {
  const command = installCommand(ctx.root, ctx.env);
  return "Public-AI install failed (" + detail + "). Run: " + command + " . Then read AGENTS.md and .cursor/skills/align-to-monitor/SKILL.md before editing.";
}

function installedMessage() {
  return "Public-AI was not installed; the hook installed it now. Before editing, read AGENTS.md and .cursor/skills/align-to-monitor/SKILL.md, then retry this edit.";
}

function unreadMessage(ctx, missing) {
  return "Read these files before editing (session " + ctx.session + "): " + missing.join(", ") + ". Then retry this edit.";
}

function directRun() {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch (err) {
    return ignoreError(err);
  }
}

if (directRun()) main();
