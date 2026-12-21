# User install coexists with user AI files

**Date:** 2026-12-14
**Branch:** `main` (push policy: straight to `main`, no PR)
**Status:** planned

## Context

- `public-ai-user` ([bin](../../../../packages/public-ai-sync/bin/user.mjs) → [user-home.mjs](../../../../packages/public-ai-sync/lib/user-home.mjs) → [install-self-skills.mjs](../../../../repo/install-self-skills.mjs), [_plan](../../../../repo/install-self-skills_plan.mjs), [_names](../../../../repo/install-self-skills_names.mjs)) assumes the home holds only pack links
- Read from: `origin/main` 2fa1216
- Baseline on this laptop, `node repo/install-self-skills.mjs --check --home "$HOME"`: `conflict: 5` = real skill dirs `grill-me`, `jira-board-watch`, `voice`, `watch-teams-mrs`, plus real `~/.claude/CLAUDE.md`. Each run exits 1 and invites deletion; 4 user skills were moved away once
- Defects in `install-self-skills_plan.mjs`:
  - `unwanted()` returns CONFLICT for any non-link entry
  - `unwanted()` keeps (`null`) every link outside the current pack, so links into a former checkout survive a skill rename (`ticket`→`request`, `atpir*`→`rapir*`)
  - `HOME_RULES` links `~/.claude/CLAUDE.md`; a real file there conflicts
  - `repo/ai-setup/AGENTS.md` links `../../shared/…`; from `~/.claude/` or `~/.gemini/` that is `~/shared/…`, missing
- Installer code ships in the pack clone, not the npm package: `locatePack` (user-home.mjs) uses `PUBLIC_AI_DIR`, an ancestor checkout, or a clone of `main` into `~/.public-ai/src`. Slices 1-3 reach users once on `main`; the npm release carries the README and usage text
- Global install already skips the consumer sync: `globalNpm` in [config.mjs](../../../../packages/public-ai-sync/lib/config.mjs) reads `npm_config_global`
- Claude Code docs ([memory](https://code.claude.com/docs/en/memory)): `~/.claude/rules/**/*.md` loads recursively at session start, symlinks allowed, no external-import approval for user scope. Skills ([skills](https://code.claude.com/docs/en/skills)): enterprise over personal over project; plugin skills namespaced

## Terms

| Term | Meaning |
| --- | --- |
| kept | User-owned entry the installer leaves alone; never drift, never conflict |
| former pack checkout | Dir with marker `repo/install-self-skills.mjs` at a path other than the current pack |
| rules file | Generated `~/.claude/rules/public-ai.md` |

## Why this approach

- One new report class, `kept`, instead of loosening `conflict`: a real collision (user dir named like a shipped skill) must stay a conflict
- Former checkouts found by the marker the installer already keys on (`MARKER` in user-home.mjs), no new state file
- Rules file under `~/.claude/rules/` because Claude Code auto-loads it; a user `CLAUDE.md` is never an install target again

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Link resolution for on-demand `shared/` (ADR 2026-12-14 rules-link-resolution) | Render `AGENTS.md` into the home destination as a marked real file, `../../shared/` rewritten to absolute `<pack>/shared/`; regenerated each run, `--check` compares content | Symlink + `~/.claude/shared` link at `~/.claude/rules/public-ai/AGENTS.md` (relies on unverified model path resolution through a symlink, adds a collidable home entry, moves the file off `public-ai.md`); `~/shared` link (pollutes home); rewriting pack links to `../shared` (breaks in-pack readers); linking all 45 `shared/*.md` into `rules/` |
| `kept` scope | Home installs only (`keepForeign`); pack-root installs keep today's conflict on real dirs | Changing pack-root behavior (out of scope) |
| Gemini rows | Same two defects found: real `~/.gemini/GEMINI.md` conflicts; `~/.gemini/AGENTS.md` links break. Fix with the shared mechanisms: `GEMINI.md` real file → kept; `AGENTS.md` rendered | Leave as is (same bug) |
| Skill precedence (AC-6) | Docs answer: personal `~/.claude/skills` wins over project `.claude/skills` (quoted in README). Local run: `Not verified:` | Asserting without a source |

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| kept-user-entries | User entries report `kept`; exit 0; JSON gains `kept` and `keptPaths` | ~40 lines, 3 files | none | `repo/install-self-skills_plan.mjs`, `repo/install-self-skills.mjs`, `repo/install-self-skills.test.sh` |
| stale-pack-links | Remove links into a former checkout for unshipped names | ~50 lines, 4 files | kept-user-entries | `repo/install-self-skills_former.mjs` (new), `repo/install-self-skills_plan.mjs`, `repo/install-self-skills.test.sh`, `packages/public-ai-sync/test/public-ai-user.test.mjs` |
| rules-file | Rules install as `~/.claude/rules/public-ai.md`; `CLAUDE.md` untouched; links resolve | ~120 lines, 5 files | stale-pack-links | `repo/install-self-skills_rules.mjs` (new), `repo/install-self-skills_plan.mjs`, `repo/install-self-skills.test.sh`, `packages/public-ai-sync/lib/user-home.mjs`, `packages/public-ai-sync/test/public-ai-user.test.mjs` |
| coexist-docs | READMEs: fallback registry, Node reinstall, global skip, precedence, kept, rules file | ~40 lines, 4 files | rules-file | `packages/public-ai-sync/README.md`, `README.md`, `repo/ai-setup/README.md`, `repo/ai-setup/AGENTS.md` |
| check-refresh | `--check` with a cached `~/.public-ai/src` older than remote `main` plans from an ephemeral clone of `main` | ~15 lines, 2 files | rules-file | `packages/public-ai-sync/lib/user-home.mjs`, `packages/public-ai-sync/test/public-ai-user.test.mjs` |
| release-observe | Push to `main`, observe the bump and publish | no files | coexist-docs | none |

Slices 1-3 share `install-self-skills_plan.mjs`, so they run in order, not in parallel. Each is one commit.

## Concrete steps

Every step for a `fast` implementer ends with: if a check fails, stop and report. No code comments (ban-comments). Respect `.func-size` (size b: warn 20, error 40).

### kept-user-entries

1. `install-self-skills_plan.mjs`: add `KEPT = "kept"`. `unwanted(dest, ctx)`: non-link and `ctx.keepForeign` → `{ dest, kind: KEPT }`; non-link without `keepForeign` stays CONFLICT. Foreign link under `keepForeign` → `{ dest, kind: KEPT }` instead of `null`
2. `counts` adds `kept: 0`; `shape` adds `keptPaths` (like `conflictPaths`). `exitCode` ignores `kept`; `apply` skips it
3. `install-self-skills.mjs` USAGE: one line on `kept`
4. Test in `install-self-skills.test.sh` (home block): add real dir `$home/.claude/skills/own-skill` with a `SKILL.md`, a real file `$home/.claude/skills/notes.md`; assert rc 0, `.conflict` 0, `.kept` 3 (with the existing `mine` link), `keptPaths` lists them, both still on disk. Second run `--check` rc 0

### stale-pack-links

1. New `install-self-skills_former.mjs` exporting `inFormerPack(dest, pack)`: lexical target = `path.resolve(dirname(dest), readlinkSync(dest))`; climb its ancestors; first ancestor containing `repo/install-self-skills.mjs` wins; true when its `realpath` differs from `pack`; false when none
2. `unwanted`: `keepForeign && !pointsAtPack && !inFormerPack` → KEPT; otherwise REMOVE
3. Tests: fixture former pack `$TMPROOT/old` with the marker file and a skill dir `old/development/ticket`; link `$home/.claude/skills/ticket` → it, and a second link `atpir` whose target dir was deleted; link `mine2` → `$TMPROOT/plain` (no marker). After apply: `ticket` and `atpir` gone, `remove` count 2, `mine2` still a link and listed `kept`, rc 0. Link into the former pack for a name still shipped → `replace`, not remove
4. `public-ai-user.test.mjs`: add `repo/install-self-skills_former.mjs` to `COPIES`

### rules-file

1. New `install-self-skills_rules.mjs` takes the rule logic out of `_plan.mjs`. Rows:
   - render: `repo/ai-setup/AGENTS.md` → `.claude/rules/public-ai.md` and → `.gemini/AGENTS.md`
   - link: `repo/ai-setup/GEMINI.md` → `.gemini/GEMINI.md`
   - legacy: `.claude/AGENTS.md`, `.claude/CLAUDE.md`
2. Render: text = marker line `<!-- public-ai:generated from repo/ai-setup/AGENTS.md -->` + source with each `](../../shared/` replaced by `](<pack>/shared/`. Dest states: absent → create; symlink (old install) → replace by real file; real file starting with the marker, same text → same, differing → replace; real file without marker → kept
3. Link row: dest real file → kept (never conflict); link to pack → same or replace
4. Legacy row: dest is a link into the current or a former pack → remove; anything else (a real `CLAUDE.md`) → not touched, not listed
5. `apply` handles a `write` kind (mkdir, unlink if link, `writeFileSync`); `--check` writes nothing
6. `user-home.mjs` USAGE: list `~/.claude/rules/public-ai.md`, `~/.gemini/AGENTS.md`, `~/.gemini/GEMINI.md`; drop `~/.claude/AGENTS.md` and `~/.claude/CLAUDE.md`
7. Tests (`install-self-skills.test.sh`; replace the CLAUDE.md assertions; fixture `AGENTS.md` gets one `../../shared/density.md` link and `$root/shared/density.md` exists): rules file is a real file with marker; link target `<root>/shared/density.md` exists; real `$home/.claude/CLAUDE.md` bytes identical after apply; legacy `~/.claude/AGENTS.md` link removed; real `rules/public-ai.md` without marker → kept, bytes unchanged; real `~/.gemini/GEMINI.md` → kept, rc 0; second `--check` rc 0 (same). Against this pack (`--root "$pack" --home <tmp>`): every `](/…/shared/…)` target in the rendered file exists
8. `public-ai-user.test.mjs`: add `_rules.mjs` to `COPIES`; replace the `.claude/CLAUDE.md` readlink assertion with rules-file and `CLAUDE.md` untouched assertions

### coexist-docs

1. `packages/public-ai-sync/README.md` (User home): replace the rule-file sentence; add:
   - Expired company mirror login (e.g. CodeArtifact): `npm install -g public-ai-sync --registry=https://registry.npmjs.org/`
   - Global bin lives under the active mise or nvm Node version; after switching versions, reinstall
   - Global install skips the consumer sync; `PUBLIC_AI_SYNC_SKIP` is not needed
   - `kept` entries, never deleted; a user dir named like a shipped skill stays a conflict: rename it
2. Root `README.md` User home paragraph: same rule-file wording
3. `repo/ai-setup/README.md`: Files table row for `CLAUDE.md`; Claude Code vendor row (`~/.claude/rules/public-ai.md`, user `CLAUDE.md` untouched); Setup paragraph; replace the final `AGENTS.md links resolve…` paragraph with the rendered-file mechanism; new subsection **Repo and user skills**: personal over project, quoted, source link, `Not verified:` local run (not run, docs only)
4. `repo/ai-setup/AGENTS.md`: first paragraph's "Symlink this file…" → rendered by `public-ai-user`; no code comments
5. Grep each README for the four AC-5/AC-6 phrases

### release-observe

1. Run checks (below), `git fetch origin main`, merge if behind, push each slice commit to `main` (no force, no hook bypass)
2. Push touches `repo/**`, `packages/**`: `.github/workflows/release.yml` bumps `packages/public-ai-sync/package.json`, tags the bump, publishes ([registry-publish](../../../registry-publish.md))
3. Observe: `git fetch origin main --tags`; `git log origin/main -3` shows a `chore: bump public-ai-sync` commit newer than 2fa1216; `npm view public-ai-sync version --registry=https://registry.npmjs.org/` differs from the value recorded before the push. `gh` is not installed: run state comes from the tag and `npm view`, not the Actions page. Not published within the window → report the workflow URL, stop

## Verification

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| system | happy, critical | AC-1, AC-3 | `node repo/install-self-skills.mjs --home <tmp> --check` over a home with user skills and a real `CLAUDE.md`: `conflict:0`, `kept` ≥ 1, exit 0; `CLAUDE.md` bytes unchanged | script |
| system | critical | AC-2 | apply: link into fixture former checkout gone, `remove` counts it; link to non-pack dir remains `kept` | script |
| api | happy | AC-4 | every `](` target under `shared/` in the rendered rules file exists | script |
| api | happy | AC-5, AC-6 | grep of the three READMEs finds the fallback registry, Node reinstall, global-skip, and precedence text | script |
| system | happy | AC-7 | `npm view public-ai-sync version --registry=https://registry.npmjs.org/` differs from the value recorded before the push | script |

Checks before each push: `bash repo/install-self-skills.test.sh`, `node --test packages/public-ai-sync/test/public-ai-user.test.mjs`, `repo/run-all.sh --fast`, `repo/check-privacy.sh --strict` (the repo has no `scripts/check-privacy.sh`). Before/after JSON for the report: baseline above (`conflict: 5`); after, same command against a fixture home mirroring this laptop.

## Monitoring plan

Touches data: no (user home links only; read-only checks, then one `public-ai-user` run on this laptop)

### Acceptance criteria

- AC-1: Home install with user skills reports `conflict` 0 and exits 0
- AC-2: Stale links into a former checkout are gone; user links stay
- AC-3: `~/.claude/CLAUDE.md` is unchanged; `~/.claude/rules/public-ai.md` exists
- AC-4: Rules file `shared/` links resolve
- AC-5: READMEs document the fallback registry, Node reinstall, and global skip
- AC-6: `repo/ai-setup/README.md` states which skill copy wins
- AC-7: New `public-ai-sync` published

### Signals

| Signal | Kind | Criteria | Source | Query or command | Baseline | Threshold rule | Cadence | Failure means | Action or owner |
|---|---|---|---|---|---|---|---|---|---|
| conflict_count | works | AC-1 | installer JSON | `public-ai-user --check` then `public-ai-user`; read `.conflict` | 5 (before) | equals 0 | 5m | A user entry still blocks | Author reopens slice 1 |
| kept_paths | works | AC-1 | installer JSON | `.keptPaths` basenames | 4 conflicts (before) | equals grill-me, jira-board-watch, voice, watch-teams-mrs | 5m | User skill missed or a pack link kept | Author reopens slice 1 or 2 |
| claude_md_bytes | data | AC-3 | shell | `shasum ~/.claude/CLAUDE.md` | hash captured before the run | equals baseline | 5m | Installer wrote the user file | Author stops, restores from backup |
| rules_file | works | AC-3 | shell | `test -f ~/.claude/rules/public-ai.md` and first line is the marker | absent | equals 1 | 5m | Rules not installed | Author reopens slice 3 |
| broken_links | error | AC-2 | shell | `find ~/.claude/skills ~/.agents/skills ~/.cursor/skills ~/.grok/skills -maxdepth 1 -type l ! -exec test -e {} \; -print` | 0 listed before the run | max_abs 0 | 5m | Stale or broken link remains | Author reopens slice 2 |
| rules_links | error | AC-4 | shell | each `](/…/shared/…)` target in `~/.claude/rules/public-ai.md` passes `test -e` | none | max_abs 0 | 5m | Rendered link wrong | Author reopens slice 3 |
| readme_text | works | AC-5, AC-6 | shell | `grep -c` for `registry.npmjs.org`, `mise`, `consumer sync`, and `personal` in the three READMEs | 0 matches before | min_abs 1 each | 5m | Docs missing | Author reopens coexist-docs |
| npm_version | works | AC-7 | npm registry | `npm view public-ai-sync version --registry=https://registry.npmjs.org/`; 1 when it differs from baseline, else 0 | value recorded before the first push | equals 1 | 5m | Release did not publish | Author reads the release workflow |

### Window and cadence

- Window: one observation after the publish, up to 30 minutes for the npm version; installer signals read once after `public-ai-user`
- Cadence: 5m; stop early on a degraded verdict

### Baseline

- Captured before the first push: `shasum ~/.claude/CLAUDE.md`, the registry `npm view` value, `node repo/install-self-skills.mjs --check --home "$HOME"` JSON, the broken-link find, `npm view`
- `~/.claude/AGENTS.md` (legacy link) is expected to show one `remove`

### Rollback or escalation owner

- Decides: Cody Weber
- Contact path: this conversation
- Monitor reports evidence and a recommendation; never acts

### Out-of-scope signals

- Gemini CLI loading `~/.gemini/AGENTS.md`: `Not verified:` no Gemini CLI check
- Claude Code loading `rules/public-ai.md` in a fresh session: docs cited; a new session shows it in its loaded instructions

## Criteria

Sources

| Type | Location |
| --- | --- |
| spec | docs/align/user-install-coexist/spec.md |
| message | docs/align/user-install-coexist/alignment.md |
| rfp | none |
| reply | none |
| approval | none |

| Id | Criterion | Change | Source |
| --- | --- | --- | --- |
| AC-1 | User-owned entries report `kept`; run and `--check` exit 0 | kept-user-entries | message item 1 |
| AC-2 | Links into a former pack checkout for unshipped names are removed; non-pack links stay | stale-pack-links | message item 2 |
| AC-3 | Install never touches a real `~/.claude/CLAUDE.md`; rules install as `~/.claude/rules/public-ai.md` | rules-file | message item 3 |
| AC-4 | Every `shared/` link in the installed rules file resolves | rules-file | message item 4 |
| AC-5 | READMEs document registry fallback, Node reinstall, global-install skip | coexist-docs | message item 5 |
| AC-6 | `repo/ai-setup/README.md` states which skill copy wins | coexist-docs | message item 6 |
| AC-7 | Each behavior has a test; new `public-ai-sync` published | all slices, release-observe | message item 7 |

## Risks

| Risk | Handling |
| --- | --- |
| A link into a developer checkout of this pack (WIP skill, name not shipped on `main`) counts as a former checkout and is removed | Spec rule as agreed; README names it; re-link after the skill ships |
| Dangling pack link whose former checkout directory is gone has no marker to find | Stays `kept`; documented, not fixed (non-blocking) |
| Rendered rules file is a copy: stale after a pack edit until `public-ai-user` reruns | `--check` reports `replace`; documented in README |
| `--check` without a cached pack clones to a temp dir; paths differ so it may show `replace` | Same as skill links today; unchanged |
| Skill precedence local run not done | Docs quoted; `Not verified:` local run |
| Gemini CLI behavior with the rendered `~/.gemini/AGENTS.md` | `Not verified:` |
| Another ecosystem installer (cargo, gem, …) copies `install-self-skills*.mjs`? | Grep `COPIES`/`MARKER` users before slice 3; only `public-ai-user.test.mjs` known |

## Out of scope

- Per-repo `public-ai-sync` consumer sync
- Other ecosystem installers
- Pack-root install behavior for real dirs in discovery roots
- Linking every `shared/*.md` into `~/.claude/rules`
