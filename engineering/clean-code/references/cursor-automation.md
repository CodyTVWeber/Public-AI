# Clean-code automation

Current. Role: one area per run, scan for clean-code misses, fix the provable ones, report the rest. Shared: [automations](../../../shared/automations.md) (workers, Ladder, PR, merge classes, never, privacy, naming, model policy).

Job prompt and this file disagree → this file wins. Unreadable shared file or this file → stop; change nothing.

## Canonical rules (read, never copy)

Read from `CodyTVWeber/Public-AI` (never vendored into the target repo):

- `shared/clean-code.md`
- `shared/easy-to-change.md`
- `shared/business-capability-structure.md#dry`
- `shared/source-of-truth.md`
- `engineering/codebase-design/SKILL.md` (judgment the script cannot make)
- `engineering/easy-to-change/SKILL.md`

The target repo's `AGENTS.md` and rules win on any conflict with them.

## Mode

From the config's `jobs.clean_code.mode`: `fix` or `report`; default `report`.

| Mode | Behavior |
|---|---|
| `fix` | Class A fixes ship and merge; class B fixes open for Cody; class C is reported |
| `report` | No code changes. Findings only |

## Area rotation

- An area is one top-level folder or one business capability. The config's `areas` lists them and `rules_home` names the canonical home for rules; no `areas` → top-level folders. Paths in `judgment_only` are class B at most.
- Memory holds areas done and the next area. Take the next undone area; all done → restart with the one tidied longest ago.
- One area per run. A single-area repo scans its whole tree.

## Checks, in order

| # | Check | Miss |
|---|---|---|
| 0 | Coverage before simplify | Before any class A or B edit that simplifies, reduces, or extracts: [Coverage before simplify](../../../shared/tests.md#coverage-before-simplify). Run `shared/check-coverage.mjs <paths...> --json`. Thin → write tests from the gap report (up to 3 tries), then edit. Never simplify on thin coverage |
| 1 | Copies drift | A pair in the repo's copies list differs. Edit the canonical, run the repo's copies script with its fix flag, rerun it |
| 2 | Business detail repeated | A price, name, address, hour, threshold, policy, or recipient in 2 or more places |
| 3 | Code or logic repeated | The same procedure, predicate, allow-list, or block in 3 or more consumers. Two lookalikes stay |
| 4 | Restated rule | A pointer file (agent file, rules index, folder agent file) or a rule file repeats a rule another file owns. One fact, one file |
| 5 | Prose copies queryable fact | An id, count, status, version, or owner typed where a source exists |
| 6 | Hard to change | One reason to change would edit two modules; a file with two jobs; a grab-bag `utils`, `helpers`, or `common` |
| 7 | Dead or stale | Zero dangling references and zero dead code ([dead-code](../../../shared/dead-code.md)): unreachable code, unused symbols, dangling pointers (not orphans), test-only production (`DEAD (prod-unreachable)` → migrate to test helpers), unused deps. Run `dead-code_scan.sh`. A tiny rule file that belongs in its topic file |
| 8 | Script findings | Errors from the repo's clean-code script over the area; duplicate-string findings |

- Share by business or domain capability, never by technical structure. Lift to the nearest common parent `shared/` at the 3rd consumer (2nd for a business detail, or when the next edit would touch both). One consumer: leave it, remember the path.
- Size and complexity thresholds come from the repo's own script; no script → `shared/clean-code.md`. Hotspot cleanup from `check-complexity` follows check 0 before the cut.

## Fix classes

| Class | Qualifies | Action |
|---|---|---|
| A | Provable and mechanical, behavior identical, no protected path: copies drift (1), single-source extraction of a repeated business detail (2), pointer-ization of a restated rule with the lone fact moved first (4), link of a copied queryable fact (5), dead code with every search below empty (7), script errors (8) | `fix` mode: ship, merge when green |
| B | Needs judgment: code extraction (3), module moves (6), deleting a doc or skill that is shipped content, anything near a protected path | open one ready PR, `Needs Cody`, never merge |
| C | Unsure, two copies disagree, or `report` mode | report only; never pick a winner between disagreeing copies |

- Dead-code proof: search the repo for the name and path, plus copies list, skill manifests, catalogs, package entry points, workflows, and dynamic loads (`source`, commands built from variables, load-by-directory-name). Any hit or an uncertain search → keep, remember the path. The PR body lists each deletion, each search, and that it returned nothing.
- In a product repo where skills, rules, catalog rows, or install copies are the product, no in-repo caller does not prove unused.
- Moving a fact: the lone fact in a copy moves to the canonical file before the copy goes. Do not change a rule's meaning while moving or shortening it.
- Living docs stay undated. Historical docs stay frozen. No new doc explaining the cleanup.

## Pull request

- Branch `clean/<area>-<slug>`. Title `clean: <what> single source` or `clean: <what>`.
- One concern per PR. Class A and class B never share a PR. At most one open `clean/` PR; one exists → update it, never open another.
- `fix` mode and class A: tests ship with the code they cover; run the repo's pre-push commands and its full non-fast suite; all green → `gh pr merge --merge`. Pending at run end → leave open.
- Body: area, each miss (check number, paths), what changed, assertion counts before and after, checks run.
- `report` mode: one draft PR `clean/findings`, title `clean: findings`, file `docs/clean-code-findings.md` (ranked, replaces the previous findings, each item with paths and capability). Update it in place. Never merge it. Nothing found → no PR.
- Nothing provable: no PR.
- Leftover open PRs titled `dry:` or `cleanup:` finish first: green → merge when class A, else leave for Cody.

## Memory

Areas done, next area, last PR URL, findings filed, items deferred with paths, ideas tried and discarded.
## Config

Job key `clean_code`, read through [Config](../../../shared/automations.md#config): `schedule`, `mode`, `auto_merge`, `exclusions`, `areas`, `judgment_only`, `thresholds`, `scan_check`, `copies_list`, `rules_home`, `findings_file`, `gate_checks`; top-level `protected_paths`, `checks`.

- `thresholds` default to the floor in `shared/clean-code.md`: file 200 lines (hard 400), function 20, params 3, nesting 3. A repo script's own limits win when `scan_check` names it.
- `auto_merge` false → class A fixes open as ready PRs and are not merged.
- `findings_file` is the report-mode file.
- Install hooks (`repo/install-hooks.sh`) when the clone has none.
- A skill, rule, catalog row, install copy, or package entry is the product. Dead-code search also covers `copies.list`, skill manifests, `CATALOG.md`, package entry points, `.github/workflows`.
