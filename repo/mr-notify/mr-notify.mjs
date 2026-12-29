#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { findTransitions, keyOf, matchBlock, parseConfig, render, repoPath, stackPosition, teamsCard } from "./mr-notify_core.mjs";

const USAGE = "Usage: mr-notify.mjs scan [--dry-run]\nPosts once per MR you authored that went draft -> ready, to the target in the user-level mr-notify config.";

const configHome = process.env.XDG_CONFIG_HOME || path.join(homedir(), ".config");
const stateHome = process.env.XDG_STATE_HOME || path.join(homedir(), ".local", "state");
const configPath = process.env.MR_NOTIFY_CONFIG || path.join(configHome, "public-ai", "mr-notify");
const statePath = process.env.MR_NOTIFY_STATE || path.join(stateHome, "public-ai", "mr-notify.json");

function openMrs() {
  const out = execFileSync("glab", ["api", "--paginate", "merge_requests?scope=created_by_me&state=opened&per_page=100"], { encoding: "utf8" });
  return JSON.parse(out.replace(/\]\s*\[/g, ","));
}

function readState() {
  return existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8")) : { drafts: {} };
}

function writeState(state) {
  mkdirSync(path.dirname(statePath), { recursive: true });
  writeFileSync(statePath, JSON.stringify(state));
}

async function post(webhook, message) {
  const response = await fetch(webhook, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(teamsCard(message)),
  });
  if (!response.ok) throw new Error(`webhook ${response.status}`);
}

async function scan(dryRun) {
  if (!existsSync(configPath)) return 0;
  const blocks = parseConfig(readFileSync(configPath, "utf8"));
  const mrs = openMrs();
  const { drafts, ready } = findTransitions(readState(), mrs);
  let failed = 0;
  for (const mr of ready) {
    const key = keyOf(mr);
    const block = matchBlock(blocks, repoPath(mr.web_url) ?? "");
    if (!block?.webhook) continue;
    const message = render(block, { ...stackPosition(mr, mrs), title: mr.title, url: mr.web_url });
    try {
      if (dryRun) console.log(`[dry-run] ${key}\n${message}`);
      else await post(block.webhook, message);
    } catch (error) {
      failed += 1;
      drafts[key] = true;
      console.error(`${key}: ${error.message}`);
    }
  }
  if (!dryRun) writeState({ drafts });
  return failed ? 1 : 0;
}

const [command, flag] = process.argv.slice(2);
if (command !== "scan") {
  console.error(USAGE);
  process.exit(2);
}
process.exit(await scan(flag === "--dry-run"));
