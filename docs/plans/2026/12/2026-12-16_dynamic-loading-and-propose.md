# Dynamic loading, per-product skills, and the propose skill

**Date:** 2026-12-16
**Branch:** `main` (push policy: straight to `main`, no PR)
**Status:** planned

## Context

- Eager context = bytes every session loads before the first prompt. Prototype measure on this laptop, Claude Code view, tokens = bytes / 4 (the committed script's first run is the record; the coordinator estimate was about 14.1k against 13.8k here):

| Source | Bytes | Tokens |
| --- | --- | --- |
| `~/.claude/skills` (115 entries) name + description | 22,792 | 5.7k |
| `~/.claude/rules` (10 files) | 32,401 | 8.1k |
| Pack `AGENTS.md` (checkout only) | 27,812 | 7.0k |
| Repo `.claude/skills` (checkout only, same skills again) | 22,504 | 5.6k |
| Laptop, outside the checkout | 55,193 | 13.8k |
| Laptop, inside the checkout | 105,610 | 26.4k |

- `~/.claude/rules` bytes: `model-ids.md` 8,503; `delegate-work.md` 4,661; `output-density.md` 4,653; `public-ai.md` 3,692 (rendered from `repo/ai-setup/AGENTS.md`); `pick-model.md` 3,683; `avoid-commands.md` 3,409; `context-window.md` 1,303; `repo-toolchain.md` 1,097; `research-latest-main.md` 747; `aws-read-only-enforcement.md` 653. Seven are links into `shared/`
- Pack `AGENTS.md` sections by bytes: Automation 15,897; Rules 6,672; Personal public repo 2,081; Pointers 1,193; No business-specific content 1,040; Before any file op 521; Vendor adapters 395
- Read from: `origin/main` (head at plan time; see Release)
- Installer: `repo/install-self-skills.mjs` → [_plan](../../../../repo/install-self-skills_plan.mjs) (`LINK_ROOTS`, `HOME_SKILL_ROOTS`), [_names](../../../../repo/install-self-skills_names.mjs) (`skillsOf` reads only `name:`). Per-repo: [skill-wire.mjs](../../../../packages/public-ai-sync/lib/skill-wire.mjs) with `SKILL_LINK_ROOTS` in [vendors.mjs](../../../../packages/public-ai-sync/lib/vendors.mjs). Installer code ships in the pack clone; `public-ai-sync` ships through npm ([registry-publish](../../../registry-publish.md))
- Skill tree: `<dir>/<name>.md` plus a `SKILL.md` link; `.agents/skills`, `.claude/skills`, `.cursor/skills` hold relative links (114, 114, 114 tracked)
- Docs: Claude Code ([skills](https://code.claude.com/docs/en/skills), [memory](https://code.claude.com/docs/en/memory)): `disable-model-invocation: true` drops the description from the listing and runs on `/name`; rules without `paths:` load at launch, with `paths:` on matching reads; description cap 1,536 characters. Cursor docs (docs.grok.com, redirected from cursor.com): `disable-model-invocation` and `paths` supported; scans `.agents/skills`, `.cursor/skills`, `.claude/skills` at project and user level
- Not verified: Claude lists a project skill shadowed by a same-name personal skill; Cursor tolerance of unknown keys; claude.ai upload of pack skills (already breaks on `argument-hint` and `min-tier`)

## Terms

| Term | Meaning |
| --- | --- |
| eager context | Bytes loaded every session before the first prompt |
| slash-only | `disable-model-invocation: true`; listed nowhere eagerly, runs on `/name` |
| product | A skill root consumer: `claude`, `cursor`, `agents`, `grok` |
| core budget | Byte cap on an eager file, held by `shared/eager-budget.json` |
| double listing | One skill listed from repo `.claude/skills` and user `~/.claude/skills` |

## Why this approach

- Measure first: one script and one budget file make every later cut a number, not a claim
- Cut what the pack owns: its entry files, its skill descriptions, its duplicate root. The user's own `~/.claude/rules` stay as they are
- Frontmatter over installer rewrites: the key travels with the skill into the checkout, home, and consumer repos
- Options-weighing in one shared doc: `propose`, discover step 4, and align's ADR alternatives agree on one procedure

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Slash-only portability (ADR 2026-12-16 slash-only-portability) | Authored `disable-model-invocation: true`; `slashOnly` array in `skills-manifest.json`; check keeps both equal | `skillOverrides` in the user's `settings.json`; stripped per-product copies; sidecar file; leaving aliases eager |
| Double listing (ADR 2026-12-16 claude-root-dedupe) | Untrack and gitignore `.claude/skills`; installer skips and removes its own links there when the user level covers every shipped skill, else creates it | Rely on personal-over-project (unverified); `skillOverrides` off per skill; gitignore only |
| Product key (ADR 2026-12-16 products-key) | `products: [claude\|cursor\|agents\|grok]` in `SKILL.md`; absent = all; one `PRODUCT_ROOTS` map in the installer, mirrored in `public-ai-sync` with a parity test; unknown value reported | `vendors:`; product directories; manifest map; exclude list |
| Core budget | `AGENTS.md` ≤ 9,000 bytes; `repo/ai-setup/AGENTS.md` ≤ 4,000; budgets in `shared/eager-budget.json`; script exits 1 over | No cap; cap on tokens only |
| Core content | Entry file keeps pointers, file-op guards, privacy, vendor adapters, and links. Automation table and per-rule prose move to linked `shared/` docs | Splitting `AGENTS.md` by `@import` (imports load eagerly) |
| Code-specific rules | `paths:` frontmatter on rules whose scope is code files, set per rule by the slice from the rule's own scope line | One glob for all |
| Slash-only list | 17 aliases (`pirw`, `align-to-monitor`, `ir`, `irw`, `rw`, `pi`, `pir`, `vw`, `apir`, `apirw`, `apirvw`, `rapir`, `rapirw`, `rapirvw`, `rapirwdm`, `pirvw`, `pirvwdm`) + 6 `contract-*` (not `contract-build`, `contract-review`) + 9 `outcome-*` (not `outcome-discover`) + `context-reuse` + `code-review` = 33 skills. Kept model-invocable: `rapirvwdm`, `apirvwdm`, `plan`, `verify`, `review-watch`, `implement-review`, `implement-review-watch`, `plan-implement`, `contract-build`, `contract-review`, `outcome-discover`. `code-review` is slash-only: a rare, harsh audit that only `CATALOG.md` and the review README link. `outcome-discover` names `outcome-grade` as plain text, not a link. The check drops a candidate that a model-invocable skill body links | Slash-only for every `other` skill (hides skills the model routes to) |
| Tag Cursor Automation skills | None. `update-dependencies` and `clean-code` are dual-use, so no tag | Tagging on name alone |
| Tier hints | `Min tier` column in `CATALOG.md`, copied from each `SKILL.md` `min-tier`, checked by `shared/check-skill-catalog.sh`; never a filter | Filtering the listing by tier |
| `propose` shape | `development/plan/propose/{SKILL.md → propose.md, README.md}`, frontmatter `name`, `description`, `argument-hint`, `min-tier: standard`; body ≤ 60 lines; ends on one marked line `Recommendation (you decide): X because …`, then stops; never writes an ADR or a decision | A skill that decides, or that edits `alignment.md` |
| Shared options doc | `shared/options-weighing.md`: diverge (≥ 3 options, one non-obvious), agree criteria in order, weigh table, `Hinges on:` line, recommendation line | Three private copies |
| User rules, recommendation only | Candidates to make on-demand in the user's own setup: `model-ids.md` (8,503 B; read when picking a model via [pick-model](../../../../shared/pick-model.md)), `delegate-work.md` + `pick-model.md` (8,344 B together; load when spawning), `avoid-commands.md` (3,409 B). Together 20,256 B ≈ 5.1k tokens, with a `paths:` frontmatter or a pointer line. This plan does not edit them | Editing the user's files |

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| eager-measure | Script, budgets, test: bytes and tokens per root | ~120 lines, 5 files | none | `shared/measure-eager-context.sh`, `shared/measure-eager-context.mjs`, `shared/measure-eager-context_roots.mjs`, `shared/eager-budget.json`, `shared/measure-eager-context.test.sh` |
| propose-skill | New skill, shared options doc, discover and align pointers, routing rows | ~110 lines, 9 files | none | `development/plan/propose/`, `shared/options-weighing.md`, `development/plan/discover/discover.md`, `development/plan/align/align.md`, `start-here/SKILL.md`, `CATALOG.md`, `repo/setup-repo/assets/skills-manifest.json`, `.agents/skills/propose`, `.claude/skills/propose`, `.cursor/skills/propose` |
| core-slim | Entry files under budget; moved text linked; `paths:` on code rules | ~250 lines moved, 6 files | eager-measure | `AGENTS.md`, `repo/ai-setup/AGENTS.md`, `shared/automation-table.md` (new), `shared/pack-rules-index.md` (new), `repo/setup-repo/assets/rules/` frontmatter of code-scoped rules |
| slash-only | Allowlist, frontmatter on 34 candidates, check | ~60 lines, 36 files | propose-skill, eager-measure | `repo/setup-repo/assets/skills-manifest.json` (`slashOnly`), the candidates' `SKILL.md` targets, `shared/check-slash-only.sh`, `shared/check-slash-only.mjs`, `shared/check-slash-only.test.sh` |
| tier-hints | `Min tier` column and catalog check | ~50 lines, 4 files | propose-skill | `CATALOG.md`, `shared/check-skill-catalog.mjs`, `shared/check-skill-catalog_rows.mjs`, `shared/check-skill-catalog.test.sh` |
| claude-root-dedupe | Untrack `.claude/skills`; installer coverage rule | ~70 lines, 6 files | propose-skill | `.claude/skills/` (untrack), `.gitignore`, `repo/install-self-skills_plan.mjs`, `repo/install-self-skills_cover.mjs` (new), `repo/install-self-skills.test.sh`, `repo/ai-setup/README.md` |
| products | `products:` key in installer and `public-ai-sync`; parity test | ~90 lines, 8 files | claude-root-dedupe | `repo/install-self-skills_products.mjs` (new), `repo/install-self-skills_names.mjs`, `repo/install-self-skills_plan.mjs`, `packages/public-ai-sync/lib/skill-wire.mjs`, `packages/public-ai-sync/lib/vendors.mjs`, `packages/public-ai-sync/test/public-ai-sync-wire.test.mjs`, `repo/install-self-skills.test.sh`, `packages/public-ai-sync/README.md` |
| register-checks | List new scripts in the automation table; run-all picks tests up | ~15 lines, 2 files | core-slim, slash-only, tier-hints, products, eager-measure | `shared/automation-table.md`, `repo/install-hooks.sh` |
| release-observe | Push to `main`, observe the bump and publish | no files | register-checks | none |

Parallel plan, each slice one commit:

| Wave | Slices | Parallel-safe |
| --- | --- | --- |
| 1 | eager-measure, propose-skill | yes: disjoint paths |
| 2 | core-slim, slash-only, tier-hints, claude-root-dedupe | yes: disjoint paths (`AGENTS.md` set; manifest and `SKILL.md` set; `CATALOG.md` set; installer and `.claude/skills` set) |
| 3 | products | no: shares `install-self-skills_plan.mjs` with claude-root-dedupe |
| 4 | register-checks, release-observe | no: after all |

Workers share `main`: each merges `origin/main` then pushes; no shared cache builds. Each stages only its owned paths; unrelated uncommitted files in the working tree stay unstaged.

## Concrete steps

Every step for a `fast` implementer ends with: if a check fails, stop and report. No code comments (ban-comments). Respect `.func-size` (size b: warn 20, error 40). Names follow `<skill>_<specifics>.<ext>`.

### eager-measure

1. `measure-eager-context.mjs` takes `--home DIR`, `--root DIR`, `--scenario outside|checkout`, `--budget FILE`. For each skill root (`~/.claude/skills`, and repo `.claude/skills` in the checkout scenario) it sums bytes of `name` + `description` per listed skill, resolving links, and skipping skills with `disable-model-invocation: true`. It sums rules bytes: files under `~/.claude/rules` with no `paths:` frontmatter, plus `AGENTS.md` and `CLAUDE.md` in the checkout scenario. Prints JSON `{roots:[{name,bytes,tokens}], rules, entry, total}`, tokens = ceil(bytes / 4)
2. `_roots.mjs` holds root discovery and frontmatter reads so each function stays under the floor
3. `eager-budget.json`: `{"agentsMd": 9000, "userRulesFile": 4000, "checkoutClaudeTokens": 15000, "outsideTokens": 12600}`; script exits 1 and names the key when a measured value is over, only for budgets whose inputs exist
4. Test: fixture home and pack with known byte counts; assert totals, a `disable-model-invocation` skill excluded, a `paths:` rule excluded, double listing counted twice, exit 1 over budget
5. Record the baseline JSON on this laptop for both scenarios (paste into the monitoring baseline)

### propose-skill

1. `shared/options-weighing.md` (≤ 40 lines): steps diverge, criteria, weigh table, hinge, recommendation; the rule that the recommendation line is the only judgment and nothing is recorded
2. `development/plan/propose/propose.md` (≤ 60 lines) in the shape of the other `plan/` skills: frontmatter via `SKILL.md` link; steps 1 restate the choice and ask for criteria, end the turn; 2 list ≥ 3 options with one non-obvious; 3 weigh table in the human's criteria order; 4 `Hinges on:` line; 5 `Recommendation (you decide): X because …`; stop. Rule: never write an ADR, never mark a decision. `README.md` per skill convention
3. `discover.md` step 4: replace the private solutions procedure with one line pointing at `options-weighing.md` and `propose`
4. `align.md` step 5: when an ADR has an open choice, run `propose` first; the ADR records the human's pick
5. Rows: `start-here/SKILL.md` routing, `CATALOG.md` (class `other`), manifest `other`. Links in the three skill roots, relative as the others. Run `shared/check-skill-catalog.sh`, `shared/check-min-tier.sh`, `shared/check-links.mjs`

### core-slim

1. Run the script on a clean clone of `origin/main`; record the number
2. Move the Automation section to `shared/automation-table.md`, and the Rules section link list to `shared/pack-rules-index.md`; replace each in `AGENTS.md` with one sentence and a link. Keep Pointers, Before any file op, privacy, Vendor adapters, No business-specific content
3. `repo/ai-setup/AGENTS.md` to ≤ 4,000 bytes by linking instead of restating
4. For each file in `repo/setup-repo/assets/rules/` whose first lines scope it to code files, add `paths:` with that scope's globs; leave workflow rules (change pipeline, density, delegation) without it
5. `check-links.mjs` exits 0; the measure script passes the two budgets; `repo/setup-repo/scripts/check-copies.sh` exits 0

### slash-only

1. Add `slashOnly` array to the manifest from the Decisions row
2. `check-slash-only.mjs`: frontmatter `disable-model-invocation: true` set equals the array; every array name is a skill; no model-invocable skill body links a slash-only skill (CATALOG, README, start-here exempt); exit 1 names each offender
3. Run the check; any candidate it flags as linked leaves the array (and stays model-invocable); add the key to each remaining `SKILL.md` frontmatter
4. Test: fixture with a listed skill missing the key, an unlisted skill with it, and a linked slash-only skill: each exits 1

### tier-hints

1. `CATALOG.md` gains a `Min tier` column after `Class`; value is the skill's `min-tier`, or `-` when none
2. `check-skill-catalog_rows.mjs` reads the column and compares with the `SKILL.md` value; mismatch exits 1. No other file reads the column to filter
3. Test: changed `min-tier` in a fixture exits 1

### claude-root-dedupe

1. `install-self-skills_cover.mjs` exports `userLevelCovers(home, pack, names)`: true when `<home>/.claude/skills/<n>` is a link into this pack for every name
2. `_plan.mjs`: pack-root mode (no `--home`) drops `.claude/skills` from the roots when covered (own links there → `remove`), else keeps it
3. `git rm -r --cached .claude/skills`, add `/.claude/skills/` to `.gitignore`
4. Tests: covered fixture plans no `.claude/skills` create and removes own links; uncovered fixture creates them; partial coverage creates them
5. `repo/ai-setup/README.md`: one paragraph, why and the cloud-run step (`node repo/install-self-skills.mjs`)

### products

1. `_products.mjs` exports `PRODUCT_ROOTS` (`claude` → `.claude/skills`, `cursor` → `.cursor/skills`, `agents` → `.agents/skills`, `grok` → `.grok/skills`) and `rootsFor(products)`: absent → all; unknown → throws a named error
2. `_names.mjs`: `skillsOf` also returns each skill's `products`; `_plan.mjs` `linkMap` filters by root
3. `skill-wire.mjs` and `vendors.mjs`: same map and filter; a parity test compares both maps
4. Tests: fixture `products: [cursor]` links under `.cursor/skills` only in both paths; unknown value exits non-zero
5. `packages/public-ai-sync/README.md`: one line on `products:`

### register-checks

1. Add rows for `measure-eager-context.sh` and `check-slash-only.sh` to `shared/automation-table.md`
2. `repo/install-hooks.sh`: add `check-slash-only.sh` beside the catalog check at commit time (the file already runs the catalog check). `*.test.sh` files are picked up by `repo/run-all.sh`

### release-observe

1. Record `npm view public-ai-sync version --registry=https://registry.npmjs.org/`; run checks (below); `git fetch origin main`; merge if behind; push each slice commit, no force, no hook bypass
2. Push touches `packages/**`: `.github/workflows/release.yml` bumps, tags, and publishes
3. Observe: `git fetch origin main --tags`; `git log origin/main -3` shows a `chore: bump public-ai-sync` commit; `npm view` differs from the recorded value. Not published within the window: report the workflow URL, stop

## Verification

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| api | happy, critical | AC-1, AC-2, AC-8 | fixture totals match; over budget exits 1; `wc -c AGENTS.md` ≤ 9,000 and `repo/ai-setup/AGENTS.md` ≤ 4,000; `check-links.mjs` exits 0; before and after JSON | script |
| api | happy, critical | AC-3, AC-6, AC-7 | `check-slash-only.sh` exits 0, and 1 on each fixture offender; catalog check exits 0, and 1 on a changed `min-tier`; `check-skill-catalog.sh` and `check-min-tier.sh` exit 0; grep finds `options-weighing.md` in discover, align, propose | script |
| system | happy, critical | AC-4 | `git ls-files .claude/skills` empty; covered fixture: no pack-root `.claude/skills`; uncovered: created | script |
| system | happy, critical | AC-5 | `products: [cursor]` fixture links in `.cursor/skills` only, in the installer and in a `public-ai-sync` consumer; unknown value exits non-zero | script |
| system | happy | AC-9 | `npm view public-ai-sync version --registry=https://registry.npmjs.org/` differs from the pre-push value | script |

Checks before each push: the slice's own `*.test.sh` or `node --test`, `repo/run-all.sh --fast`, `shared/check-skill-catalog.sh`, `shared/check-min-tier.sh`, `repo/check-privacy.sh --strict`. Release observation for AC-9 runs once after all slices land.

Eager totals, target (the script's actual output replaces these in the report):

| Scenario | Before | After target | Cut |
| --- | --- | --- | --- |
| Laptop, outside the checkout | 55,193 B, 13.8k | ≤ 50,000 B, ≤ 12.6k | slash-only 5,229 B |
| Laptop, inside the checkout | 105,610 B, 26.4k | ≤ 60,000 B, ≤ 15.0k | slash-only 5,229 B; `.claude/skills` 22,504 B; `AGENTS.md` ≥ 18,812 B |
| With the user-rules recommendation applied | n/a | outside ≤ 29,800 B, ≤ 7.5k | 20,256 B, outside this plan |

## Monitoring plan

Touches data: no (home links and read-only measurement; one `public-ai-user` run on this laptop)

### Acceptance criteria

- AC-1: Script reports bytes and tokens per root and exits 1 over a budget
- AC-2: Entry files within budget; moved text linked
- AC-3: Slash-only set equals the array; none linked from a model-invocable skill
- AC-4: Checkout lists each skill once
- AC-5: Product-tagged skill links only in its roots
- AC-6: Catalog shows `Min tier`
- AC-7: `propose` listed and routed
- AC-8: Eager totals fell
- AC-9: New `public-ai-sync` published

### Signals

| Signal | Kind | Criteria | Source | Query or command | Baseline | Threshold rule | Cadence | Failure means | Action or owner |
|---|---|---|---|---|---|---|---|---|---|
| eager_total_outside | works | AC-1, AC-8 | shell | `shared/measure-eager-context.sh --home "$HOME" --scenario outside` `.total.tokens` | 13.8k (before) | max_abs 12600 | 5m | Cut missing | Author reopens slash-only |
| eager_total_checkout | works | AC-4, AC-8 | shell | same with `--scenario checkout --root "$PWD"` | 26.4k (before) | max_abs 15000 | 5m | Double listing or large entry file | Author reopens claude-root-dedupe or core-slim |
| entry_bytes | data | AC-2 | shell | `wc -c AGENTS.md repo/ai-setup/AGENTS.md` | 27,812 and 3,692 | max_abs 9000 and 4000 | 5m | Budget exceeded | Author reopens core-slim |
| propose_listed | works | AC-7 | shell | after `public-ai-user`: `test -L ~/.claude/skills/propose`; `grep -c propose start-here/SKILL.md CATALOG.md` | absent | min_abs 1 | 5m | Skill not installed or routed | Author reopens propose-skill |
| aliases_slash_only | works | AC-3 | shell | `shared/check-slash-only.sh`; `grep -l disable-model-invocation ~/.claude/skills/apirvw/SKILL.md` | absent | equals 1 | 5m | Key not shipped | Author reopens slash-only |
| repo_claude_root | works | AC-4 | shell | `git ls-files .claude/skills` prints nothing; `find .claude/skills -type l` prints nothing after `public-ai-user` | 114 | equals 0 | 5m | Root still tracked or linked | Author reopens claude-root-dedupe |
| product_links | works | AC-5 | shell | `public-ai-user --check` fixture skill `products: [cursor]`; link only in `.cursor/skills` | none | equals 1 | 5m | Wrong roots | Author reopens products |
| broken_links | error | AC-4 | shell | `find ~/.claude/skills ~/.agents/skills ~/.cursor/skills ~/.grok/skills -maxdepth 1 -type l ! -exec test -e {} \; -print` | 0 listed before | max_abs 0 | 5m | Stale link after the run | Author reopens claude-root-dedupe |
| catalog_checks | error | AC-6, AC-7 | shell | `shared/check-skill-catalog.sh`, `shared/check-min-tier.sh` exit codes | 0 | equals 0 | 5m | Catalog and skills disagree | Author reopens tier-hints |
| npm_version | works | AC-9 | npm registry | `npm view public-ai-sync version --registry=https://registry.npmjs.org/`; 1 when it differs from baseline, else 0 | value recorded before the first push | equals 1 | 5m | Release did not publish | Author reads the release workflow |

### Window and cadence

- Window: one observation after the publish, up to 30 minutes for the npm version; installer and measure signals read once after `public-ai-user`
- Cadence: 5m; stop early on a degraded verdict
- Steps: run `public-ai-user` on this laptop; measure eager context in both scenarios and compare with the baseline; confirm `propose` is installed and routed; confirm aliases carry `disable-model-invocation`; open a fresh Claude Code session in the checkout and read its skill listing for each name once. A fresh-session listing check is manual: `Not verified:` until run

### Baseline

- Captured before the first push: both measure runs, `git ls-files .claude/skills | wc -l`, the broken-link find, `npm view` value

### Rollback or escalation owner

- Decides: Cody Weber
- Contact path: this conversation
- Monitor reports evidence and a recommendation; never acts

### Out-of-scope signals

- Cursor skill listing after the change: `Not verified:` no Cursor run
- Claude listing of a shadowed skill: `Not verified:`; the dedupe does not depend on it

## Criteria

Sources

| Type | Location |
| --- | --- |
| spec | docs/align/dynamic-loading-and-propose/spec.md |
| message | docs/align/dynamic-loading-and-propose/alignment.md |
| rfp | none |
| reply | none |
| approval | none |

| Id | Criterion | Change | Source |
| --- | --- | --- | --- |
| AC-1 | Measure script prints bytes and tokens per root and exits 1 over a budget | eager-measure | message item 7 |
| AC-2 | `AGENTS.md` ≤ 9,000 bytes, `repo/ai-setup/AGENTS.md` ≤ 4,000; moved text linked; code-scoped rules carry `paths:` | core-slim | message item 1 |
| AC-3 | Slash-only list equals the frontmatter set; no model-invocable skill links one | slash-only | message item 2 |
| AC-4 | `.claude/skills` untracked; one listing per skill with a user install; recreated without one | claude-root-dedupe | message item 3 |
| AC-5 | `products:` limits links to the named roots in the installer and `public-ai-sync` | products | message item 4 |
| AC-6 | `CATALOG.md` shows `Min tier`, checked, never a filter | tier-hints | message item 5 |
| AC-7 | `propose` exists, shared options doc used by discover and align, rows added, catalog check passes | propose-skill, register-checks | message item 6 |
| AC-8 | Before and after eager totals recorded; after is lower | eager-measure, core-slim, slash-only, claude-root-dedupe | message item 7 |
| AC-9 | New `public-ai-sync` published | products, release-observe | message item 4 |

## Risks

| Risk | Handling |
| --- | --- |
| A model-invocable skill or chain calls a slash-only skill through the Skill tool | The check fails on any such link; a flagged candidate stays model-invocable |
| `.claude/skills` untracked: cloud Claude runs on the pack see no skills until the installer runs | README names the step; installer recreates the root when no user install covers the pack |
| Another author edits `AGENTS.md` while core-slim runs | core-slim fetches and merges `origin/main` before each push; it stages only its own paths |
| Moved text goes unread when nothing links to it | Entry file keeps one linked sentence per moved section; `check-links.mjs` must pass |
| `paths:` on a rule that is not code-only hides it from a doc task | Only rules whose own first lines scope them to code files |
| Cursor reads `.claude/skills` as compatibility; untracking removes it from cloud Cursor runs on the pack | Cursor also reads `.agents/skills` and `.cursor/skills`, still tracked |
| Cursor and others may reject `disable-model-invocation`: Not verified | Cursor docs list it; others ignore unknown keys per their docs; monitor reads the Cursor listing manually |
| Product map drifts between installer and npm package | Parity test in `public-ai-sync-wire.test.mjs` |
| Consumer repos get `products:` only after the npm release | Release observation is a slice |
| Shared push to `main` by parallel workers | Each fetches, merges, then pushes; no force |
| Privacy hook blocks version pins and tracker keys | Plan and docs avoid both |

## Out of scope

- Changing the user's own `~/.claude/rules` files; list above is a recommendation
- Filtering skills by tier
- Removing Cursor cross-root duplicates beyond `.claude/skills`
- A runtime loader
