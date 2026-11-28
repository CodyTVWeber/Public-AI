# public-ai-sync consumer wiring

Date: 2026-11-28
**Branch:** `cursor/consumer-wire-guide-2a3d`
**Status:** implemented

As of 2026-11-28 the package README describes install mechanics. It does not tell a consumer how to wire CI, Husky, linter ignore lists, or size floors. `setup-repo` still presents tracked-copy bootstrap as the path for another repo. Auto `install-hooks.sh` writes into an existing `core.hooksPath` (Husky). `.claude/` as a real directory blocks every Claude child link.

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| How agents learn the consumer path | README **Wire a consumer** + CI/AGENTS snippets + `setup-repo` distribution table | Keep install-only README; rely on bootstrap copies |
| Husky / foreign hooks | Skip auto `install-hooks.sh` when `.husky/` exists, `core.hooksPath` is set, or `PUBLIC_AI_SYNC_SKIP_HOOKS=1` | Tracked no-op stub as the only escape |
| Existing `.claude/` | Merge children like `scripts/` | Whole-dir skip; manual `rules` symlink |

## Concrete steps

1. Merge `.claude/` children. Skip auto git-hook install when Husky or `core.hooksPath` is present
2. Document empty-consumer wiring: `npm ci` in CI, Husky call paths under `skills/setup-repo/assets/scripts/`, omit `.mr-size` / `.func-size` for hard product floors, ignore synced trees in product tools
3. Ship `github-ai-guardrails-npm.yml`, `gitlab-ai-guardrails-npm.yml`, `AGENTS.guardrails-sync.md`
4. Point root README and `setup-repo` at `public-ai-sync` for npm consumers

## Out of scope

- Replacing `setup-repo` bootstrap
- Changing Husky snippets that still name `scripts/clean-code/` for tracked-copy installs
- Publishing an npm release in this change
