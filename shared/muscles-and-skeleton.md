# Muscles and skeleton

Deterministic systems are the **skeleton**: scripts, linters, CI jobs, git hooks, analyzers. They take the brunt of compute. Indeterministic models are the **muscles**: flexible glue and open judgment. **Decision models** are the **connectors** between skeleton and muscles (like tendons between bones and muscles): fixed-choice classifiers that sit between deterministic checks and generative judgment. Maximize skeleton coverage first; add a connector when one fits; then muscles. Minimize token spend. Intake tier order: [Deterministic first](../development/intake/references/sub-intake.md#deterministic-first).

## Split

| Skeleton | Connectors | Muscles |
|---|---|---|
| Math, counts, diffs, grep, lint, size, order | Decision model: fixed choices + probability | Open judgment a script or decision model cannot encode |
| Repeatable, cheap, same result every run | Cheap middle filter; flags pass/fail/doubtful | Glue between rigid tools; one-off synthesis |
| CI, git hooks, agent-hook analyzers | Optional when a fixed-choice model fits | Write, wire, and refine those checks |

Never spend tokens on work a script can finish in milliseconds. Work that can be a script becomes a script before the next similar task. Combine read-only lookups into one shell call (`rg`, `find … -exec`) ([avoid-approval-commands](avoid-approval-commands.md)).

## Process

A process change is merged scripts (and the unit, timer, or config files those scripts install). Device copies are deploy outputs, not sources.

| Lives | Does not |
|---|---|
| Merged script in git | A hand edit on a device |
| Merged unit the deploy script copies | A unit that exists only on the box |
| Skill that names the script | A routine prompt that is the process |

Routines call scripts. They do not hold the steps.

## Wrap scripts

AI still writes skills, rules, and hooks. Each names a script or CI job for heavy analysis; the AI layer adds judgment on top.

| Layer | AI owns | Script owns |
|---|---|---|
| Rule | Floor, when it fails, who judges the gap | Thresholds, parse, pass/fail |
| Skill | When to run, how to read output, next action | Analysis, catalogs, diffs |
| Hook | When it fires, fail vs note | The check it calls |
| CI | Required jobs; same scripts as local | Identical pass/fail |

Pattern: artifact → script → findings → AI judges only gaps ([deterministic-checks.md](deterministic-checks.md)). Point the artifact at the script; never re-implement the analysis.

## Examples

| Work | Script | AI on top |
|---|---|---|
| Lint, comments, nesting, function size, call order | `code-quality-check.sh` | Extraction boundary, names vs docs |
| MR size | `check-mr-size.sh` | How to slice the concern |
| Docs kind | `lint-docs.sh` | Which facts belong in which doc |
| Script language · copy drift | `check-languages.sh` · `check-copies.sh` | — |
| DB outcome in tests | `check-db-outcome.sh` | Query after every migration vs file quote |
| Default-deny SQL tables | `check-default-deny.sh` | CREATE TABLE without row security, or GRANT to anon or public |
| Import cycles | `check-import-cycles.sh` | Code-file circular imports |
| Complexity hotspots | `check-complexity.sh` | Which folder or file to split first |
| Coverage before simplify | `check-coverage.sh` | Adequacy gate and gap report before a simplify edit |
| Architecture layers | `check-architecture.sh` | Group cycles, upward deps, loose shared sprawl |
| Stable dependencies | `check-stability.sh` | Ca/Ce/I direction; unit cycles; hubs |
| Backup before medium or high deploy | `check-backup-evidence.sh` | Evidence file covers each declared environment |
| Dead code, dangling refs, unused deps | `dead-code_scan.sh` | Dynamic loads, live URLs, stale env keys |

## Feedback loop

1. Write the script. Point the skill, rule, or hook at it. Hook the same check into CI or local hooks
2. Run the script; its result is the decision ([deterministic-checks.md](deterministic-checks.md))
3. Poke findings: false positive, miss, or threshold noise → fix the script, not the one case
4. Repeat until the skeleton covers the mechanical part; AI keeps only judgment

Don't: re-derive a count the script printed · eyeball lint a script already ran · grow a skill with analysis the script should own · ssh in and edit a unit · encode a schedule or filter only in a bot prompt · leave the only copy of a process on a device

Any checking, processing, or similar work: try cheapest-first layers — skeleton → connector (decision model when one fits) → cheaper model → expensive/human ([layered-judgment](layered-judgment.md)).
