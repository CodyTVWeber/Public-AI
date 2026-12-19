# Install-then-read project hook

**Date:** 2026-12-16
**Branch:** `cursor/install-read-gate-6cd1`
**Status:** planned

## Context

- Request: none. Kickoff says no tracker URL. Align: `docs/align/install-read-gate/` (uncommitted). `Aligned: yes`. Confirmed by: kickoff author
- Read from: `origin/main` `ca4e78447dcb7d7ae0a623752168fbde6d635857`
- `assess.sh` on a short restatement: size medium, vagueness low, ui false
- Skills from `public-ai-sync` land in gitignored `.public-ai/` and links ([README](../../../../packages/public-ai-sync/README.md)). A fresh clone has no `AGENTS.md` link and no `.cursor/skills/` link until install
- Cloud agents load committed `.cursor/hooks.json` only. Home-folder hooks do not run. `sessionStart` does not run. `beforeMCPExecution` does not run. Command hooks only. `preToolUse`, `beforeShellExecution`, `beforeReadFile`, and `postToolUse` do run
- Exit code 2 blocks, same as `permission: deny`. `failClosed: true` blocks a crash, a timeout, and other hook failures. Permission hooks also block invalid JSON output
- MCP tool names on `preToolUse` use the form `MCP:<tool name>`
- Grok Build CLI maps to PreToolUse and PostToolUse, 5 second default timeout, fail-open, trust required. That host is not the fail-closed gate
- Ecosystem installers keep `bootstrap.sh` as the tracked-copy command for product trees. This change does not add a tracked skill tree. It commits one hook pair
- Do not commit materialized skill files into consumer branches

## Terms

| Term | Meaning |
| --- | --- |
| project hook | Command hook in committed `.cursor/hooks.json` |
| marker file | `AGENTS.md` or `.cursor/skills/align-to-monitor/SKILL.md`, symlink followed |
| read log | `.git/public-ai-gate/<session>/reads.log`, one marker key per line |
| fail-closed | Crash, timeout, or deny blocks the tool call |

## Why this approach

- The hook file has to be on the clone, because install has not run on a fresh cloud agent
- Sync writes real files and omits them from the managed gitignore block, so the consumer can commit them
- Skills stay gitignored links
- The sandbox prototype is the behavior reference: same events, same read keys, same shell heuristic, same per-session log. Product deltas: exit 2 on deny, real install command, no comments, no stub installer shipped

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Where the hook lives | Committed `.cursor/hooks.json` and `.cursor/hooks/public-ai-gate.mjs` | Gitignored link; home-folder hook |
| Canonical script | `packages/public-ai-sync/assets/public-ai-gate.mjs`, copied byte-for-byte to `.cursor/hooks/public-ai-gate.mjs` | A second implementation |
| Consumer delivery | `sync` writes the pair when the script is missing or still contains `PUBLIC_AI_GATE_INSTALL`; a foreign script is left in place. `hooks.json` gains the four entries and keeps other hooks | Replacing a foreign `hooks.json` |
| Install command | `npm install && npx public-ai-sync`, unless `packages/public-ai-sync/bin/sync.mjs` exists, then `node repo/install-self-skills.mjs`. `PUBLIC_AI_GATE_INSTALL` overrides | Shipping the sandbox stub |
| Deny | stdout JSON `permission` and `decision` `deny`, then exit 2 | Exit 0 with a warning |
| Read hooks | `beforeReadFile` and `postToolUse`, timeout 30, fail-open | `failClosed` on reads, which would block the read the gate requires |
| MCP | `preToolUse` names matching `MCP:` plus a write-like verb | `beforeMCPExecution` |

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| gate-script | Deny, install, per-session reads, then allow | ~220 support lines, 2 files | none | `packages/public-ai-sync/assets/public-ai-gate.mjs`, `packages/public-ai-sync/test/public-ai-gate.test.sh` |
| sync-ship | Sync writes the committable pair and the README step | ~180 support lines, 4 files | gate-script | `packages/public-ai-sync/lib/cursor-hooks.mjs`, `packages/public-ai-sync/lib/run.mjs`, `packages/public-ai-sync/package.json`, `packages/public-ai-sync/test/public-ai-sync-cursor-hook.test.mjs`, `packages/public-ai-sync/README.md` |
| repo-hook | This repo loads the same hook; rule text names the gate and the open bypasses | ~40 support, ~40 docs | gate-script | `.cursor/hooks.json`, `.cursor/hooks/public-ai-gate.mjs`, `repo/setup-repo/scripts/copies.list`, `.privacyexempt`, `AGENTS.md`, `repo/setup-repo/assets/AGENTS.guardrails-sync.md` |

## Concrete steps

### gate-script

1. Add `packages/public-ai-sync/assets/public-ai-gate.mjs`. Node ESM, built-ins only, no comments. Shebang `#!/usr/bin/env node`. One self-contained file. Each function under 40 logic lines. File under 200 lines; if it will not fit, split into sibling modules under `assets/` imported with relative paths and copy every sibling in later slices
2. Events, from stdin JSON. Accept `hook_event_name` or `hookEventName`, `conversation_id` or `sessionId` or `session_id`, `tool_name` or `toolName`, `tool_input` or `toolInput`, `workspace_roots[0]` or `workspaceRoot`, `CURSOR_PROJECT_DIR`
3. Marker existence: `fs.statSync` (follows symlinks) `isFile` for both marker files
4. Read keys: `AGENTS.md` and `.cursor/skills/align-to-monitor/SKILL.md`. Also accept the realpath forms the prototype accepts (`.public-ai/AGENTS.md`, skill paths under `.cursor`, `.agents`, `.claude`, `.codex`, `.public-ai`, `skills/`, `development/chains/`)
5. Record a read only after both marker files exist. One line per key in the session read log. Reads before install do not count
6. `beforeReadFile` records `file_path` and allows (exit 0). A Read-like tool (`read`, `read_file`, `readfile`) on `preToolUse` or `postToolUse` records the tool path and allows
7. `postToolUse` for a shell tool records marker paths the command string mentions, then allows. A shell mention is a read. Leave that hole open
8. Modifying calls: Write, StrReplace, Delete, and the prototype tool-name list; `beforeShellExecution` or a shell tool whose command matches the prototype write heuristic; `MCP:` tool names that also match `write|edit|create|delete|update|patch|move|push_files`
9. Non-modifying calls allow
10. Missing marker: run install (lock as the prototype does, timeout 240000 ms), then deny even when install succeeds. Install failure denies with the command string in the message
11. Installed but a key missing from the read log: deny, name the missing keys and the session id
12. Both keys present: allow
13. Deny JSON includes `permission`, `decision`, `reason`, `agent_message`, `user_message`. Then `process.exit(2)`. Allow JSON is `permission` and `decision` `allow`, exit 0
14. Export `installCommand(root, env)` for tests. Direct run reads stdin and decides. Default command: if `env.PUBLIC_AI_GATE_INSTALL` is set, use it; else if `packages/public-ai-sync/bin/sync.mjs` exists under root, `node repo/install-self-skills.mjs`; else `npm install && npx public-ai-sync`
15. `packages/public-ai-sync/test/public-ai-gate.test.sh` feeds the sandbox sequence (25 cases: Cursor dialect, reads before install, shell writes, install failure, Grok dialect, second session). Fixture install via `PUBLIC_AI_GATE_INSTALL` creates the two marker files and honors `PUBLIC_AI_STUB_FAIL`. Assert deny exit 2 and allow exit 0. Do not ship that fixture as a product file. Name the AC ids in the test output lines (`AC-1` through `AC-4`)

### sync-ship

1. `packages/public-ai-sync/lib/cursor-hooks.mjs` exports `ensureCursorHooks(root)`. Call it from `fillThenSwap` after `wireConsumer` and after `ensureGitignore`
2. Copy the asset to `.cursor/hooks/public-ai-gate.mjs` when the destination is missing or its text contains `PUBLIC_AI_GATE_INSTALL`. Leave a different existing file alone
3. Write or merge `.cursor/hooks.json`. Set the schema version field to 1 in code (`body.version = 1`), not as a quoted key in a markdown or test source file. Ensure these entries, and keep any other hook entries. `preToolUse` and `beforeShellExecution`: command `node .cursor/hooks/public-ai-gate.mjs`, timeout 300, `failClosed` true. `beforeReadFile` and `postToolUse`: same command, timeout 30, no `failClosed`
4. Matching means the same command string. Refresh timeout and `failClosed` on that command. Do not duplicate it
5. Add `version ^\.cursor/hooks\.json$` to `.privacyexempt`. The schema field is a false positive on the version-element check. Do not add a broad allow entry. Keep the quoted version key out of tests, the plan, and the gate script
6. A `hooks.json` that is not JSON: leave it, return non-zero from `ensureCursorHooks` without deleting it. `sync` should surface that failure (non-zero)
7. Add `assets` to `package.json` `files`
8. README **Wire a consumer**: after install, commit `.cursor/hooks.json` and `.cursor/hooks/public-ai-gate.mjs`. They are real files. The managed gitignore block does not list them. Re-run sync to refresh a file that still contains `PUBLIC_AI_GATE_INSTALL`
9. `packages/public-ai-sync/test/public-ai-sync-cursor-hook.test.mjs` uses the existing temp consumer and `sync`. Assert the pair exists, the script is a regular file, gitignore managed block has neither path, a second sync keeps a foreign script that lacks `PUBLIC_AI_GATE_INSTALL`, and a broken `hooks.json` is left unchanged. Assert `installCommand` for a temp root and for a root that has `packages/public-ai-sync/bin/sync.mjs`. Put `AC-5`, `AC-6`, `AC-7`, `AC-8` in that test file. Do not put a quoted version key in the test source

### repo-hook

1. Copy the asset to `.cursor/hooks/public-ai-gate.mjs`. Add `packages/public-ai-sync/assets/public-ai-gate.mjs	.cursor/hooks/public-ai-gate.mjs` to `repo/setup-repo/scripts/copies.list`. Add sibling rows if the asset split
2. Commit `.cursor/hooks.json` with the four entries above
3. Add this section to `AGENTS.md` (Rules) and the same section inside `repo/setup-repo/assets/AGENTS.guardrails-sync.md` before the end marker:

```markdown
### Install then read

`.cursor/hooks.json` denies an edit, a file delete, a write-like shell command, and an MCP write until `AGENTS.md` and `.cursor/skills/align-to-monitor/SKILL.md` both exist (symlinks count) and this session has a separate read record for each. A missing file runs `npm install && npx public-ai-sync` (this pack runs `node repo/install-self-skills.mjs`). The edit stays denied. Read both files, then retry.

A hook crash or timeout denies the edit (`failClosed: true` on `preToolUse` and `beforeShellExecution`).

Bypass risks, left open:

- Shell writes are pattern-matched. Unusual forms such as `ed`, `awk >`, or running a script file can miss the pattern.
- Reads can be faked. A shell command that only mentions the file, such as `ls AGENTS.md`, counts as a read. The agent can write the read log itself or create stand-in copies of the two files.
- Hooks do not run during read-only first turns some cloud agents start with.

Grok Build CLI maps these events to PreToolUse and PostToolUse, uses a 5 second default timeout, fails open, and needs trust. The Cursor project hook is the fail-closed gate.
```

4. Run `repo/setup-repo/scripts/check-copies.sh` (or `--fix` only to refresh the copy from the asset). Run the two test files. Run `repo/check-privacy.sh --strict` on the staged diff. No comments. No real names. No ticket key in the commit subject

## Risks

| Risk | Handling |
| --- | --- |
| Spoken name on the voice request is unresolved | Omitted from committed files (non-blocking) |
| Grok Build CLI fail-open and 5 second timeout | Written in the rule text. Cursor `failClosed` is the gate (non-blocking) |
| Shell-pattern and read-log bypasses | Documented in the rule text. Not closed (non-blocking) |
| `ensureCursorHooks` non-zero on a broken `hooks.json` fails consumer install | The file is left in place. The test locks that. A consumer fixes the JSON and re-runs sync |
| This repo's hook starts denying edits in later sessions until the two files are read | The required read is `AGENTS.md`, which contains the rule |

## Monitoring plan

No PROD deploy in this change. The window stays closed until deploy proof exists. Signals below are the pre-merge tests (`rare=`).

Touches data: no

## Signals

| Signal | Kind | Criteria | Source | Query or command | Baseline | Threshold rule | Cadence | Failure means | Action or owner |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| gate_sequence | error | AC-1 AC-2 AC-3 AC-4 | log search | `packages/public-ai-sync/test/public-ai-gate.test.sh` | zero failures | max_abs 0, rare=public-ai-gate.test.sh | 10m | Edit allowed with a marker missing or a read missing | Author reads the test log |
| hook_files | works | AC-5 AC-6 AC-7 AC-8 | synthetic probe | `packages/public-ai-sync/test/public-ai-sync-cursor-hook.test.mjs` | pass | equals pass, rare=public-ai-sync-cursor-hook.test.mjs | 10m | Hook pair missing after sync, or install command drifted | Author reads the test log |

## Window and cadence

- Window: closed until a later deploy proof. This PR does not deploy
- Cadence: 10m after a window exists
- Stop early on a degraded verdict

## Baseline

- Pre-merge: the two tests in the Signals table
- No PROD baseline: there is no deploy proof

## Rollback or escalation owner

- Decides: author of the change
- Contact path: the PR
- Monitor reports evidence and a recommendation

## Criteria

Sources

| Type | Location |
| --- | --- |
| spec | docs/align/install-read-gate/spec.md |
| message | docs/align/install-read-gate/alignment.md |
| rfp | none |
| reply | none |
| approval | none |

| Id | Criterion | Change | Source |
| --- | --- | --- | --- |
| AC-1 | A modifying call with a marker file missing runs install, then denies with exit 2 | gate-script | spec AC-1 |
| AC-2 | After install, a modifying call stays denied until each marker file has its own session read | gate-script | spec AC-2 |
| AC-3 | After both reads, the modifying call is allowed and exits 0 | gate-script | spec AC-3 |
| AC-4 | `preToolUse` and `beforeShellExecution` set failClosed and timeout 300 | sync-ship | spec AC-4 |
| AC-5 | Sync writes the hook pair as real files and does not gitignore them | sync-ship | spec AC-5 |
| AC-6 | Rule text says install, then read both marker files, before editing | repo-hook | spec AC-6 |
| AC-7 | Default install command is npm install and public-ai-sync; pack checkout uses install-self-skills | gate-script | spec AC-7 |
| AC-8 | Open bypasses are written in the rule text and left unfixed | repo-hook | spec AC-8 |

## Verification

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| system | critical | AC-1, AC-2, AC-3, AC-4 | A write is denied, install runs, reads are required, then the write is allowed; deny exits 2 | test |
| api | happy | AC-5, AC-6, AC-7, AC-8 | Sync leaves a committable hook pair outside the managed gitignore; the default install command matches the pack and consumer forms | test |

## Out of scope

- Closing shell-pattern, fake-read, stand-in file, or read-only-first-turn bypasses
- Materialized skill files in consumer branches
- `beforeMCPExecution`
- Grok Build CLI fail-closed mode
- Registry publish
- Push to the default branch, force-push, or a deploy
