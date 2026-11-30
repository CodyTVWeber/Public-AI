# public-ai-sync

NPM **dev dependency** that installs this pack's AI environment into a consuming repo: rules, skills, agent files, Claude hooks, scripts (lint, guard, privacy, git hooks), and code-quality runners.

## Install

```sh
npm install --save-dev public-ai-sync
```

`postinstall` and `prepare` fetch the source, replace the target folder, link boot paths at the consumer root, rewrite the managed `.gitignore` block, install git hooks when the consumer is a git repo, and add `public-ai:*` npm scripts.

Default target: `.public-ai/`
Default source: `https://github.com/CodyTVWeber/Public-AI`
Default paths: `rules`, `skills`, `AI-setup`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `PRIVACY.md`, `.claude`, `.func-size`, `.mr-size`, `scripts`

Install is not a full consumer setup. Linked files are gitignored. CI, Husky, linter ignore lists, and size floors still need the steps in **Wire a consumer**.

## Wire a consumer

Empty git repo with a `package.json`:

1. `npm install --save-dev public-ai-sync`
2. Confirm `.public-ai/` is filled and root links exist (`rules`, `skills`, `scripts/lint`, `.claude/settings.json`)
3. Copy [github-ai-guardrails-npm.yml](../../skills/repo/setup-repo/assets/ci/github-ai-guardrails-npm.yml) (or the GitLab sibling) into the consumer CI. The job **must** `npm ci` before any linked script; those paths are gitignored
4. Point git hooks at `skills/repo/setup-repo/assets/scripts/check-clean-code.sh` (pre-commit) and `skills/repo/setup-repo/assets/scripts/pre-push-gate.sh` (pre-push). Husky example:

```sh
skills/repo/setup-repo/assets/scripts/check-clean-code.sh || exit $?
skills/repo/setup-repo/assets/scripts/pre-push-gate.sh || exit $?
```

5. Ignore synced trees in the product linter / formatter / test runner: `.public-ai/**`, `skills/**`, `rules/**`, `AI-setup/**`, `scripts/lint/**`, `scripts/guard/**`, `scripts/tests/**`
6. JS/TS: import `cleanCodeRules` from `skills/repo/setup-repo/assets/lint/eslint.clean-code.js` (exists after `npm ci`). Spread into a flat-config entry; relax for tests
7. Paste [AGENTS.guardrails-sync.md](../../skills/repo/setup-repo/assets/AGENTS.guardrails-sync.md) into consumer `AGENTS.md` (keep a real `AGENTS.md` if the product index must stay tracked)

### Defaults to omit or keep

| Path | Default in this pack | Consumer that wants hard product floors |
| --- | --- | --- |
| `.mr-size` | `risk: low` → size hard caps become advisory | Omit from `publicAiSync.paths` (leave unlinked) |
| `.func-size` | `size: b` → function warn 20 / error 40 | Omit; keep profile `a` (40/80) or `c` (50/100) via env / own file |
| `AGENTS.md`, `CLAUDE.md` | Whole-file link when the name is free | Omit when the consumer already has a real file |
| `PRIVACY.md`, `scripts/check-privacy.sh` | Privacy grep for this public pack | Omit or leave unhooked on a private product repo |
| `scripts/install-hooks.sh` | Privacy + language (Bash/JS only) + skill-catalog + size | Skip: Husky / `core.hooksPath` already set, or `PUBLIC_AI_SYNC_SKIP_HOOKS=1`. Language check fails on Python and other languages |

`scripts/` and `.claude/` merge as real directories: each child is linked; a real child file stays. Other default paths link as a whole, or stay if a real file or directory already occupies the name.

### Already has files

- Real `AGENTS.md`, `CLAUDE.md`, `.claude/settings.json`, Husky: left in place
- `.claude/rules` is linked next to a real `.claude/`
- Tracked `scripts/install-hooks.sh` that is not a pack link runs as-is (a no-op stub keeps Husky even on an empty `.husky` miss)
- Product skills stay in `.claude/skills/`; pack skills live at gitignored `skills/`

## What install does

1. Copy the default paths into the target folder (atomic replace: staging, then swap)
2. Create relative symlinks at the consumer root so `$CLAUDE_PROJECT_DIR` hooks resolve. `.claude` and `scripts/` stay real directories; each child is linked. `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `PRIVACY.md`, `rules`, `skills`, `AI-setup`, `.func-size`, and `.mr-size` link as a whole when those names are free. An existing non-link file is left in place
3. Gitignore the target and every link this package created
4. Run `scripts/install-hooks.sh` when that script is present **and** the consumer has no `.husky/` directory and no `core.hooksPath`. A consumer that is not a git repo, or that already has a foreign hook plus a `.bak`, does not fail the install
5. Add `public-ai:*` npm scripts when those names are free: `public-ai:sync` (manual re-run), `public-ai:lint-docs`, `public-ai:lint-explainer`, `public-ai:lint`, `public-ai:check-languages`, `public-ai:check-copies`, `public-ai:check-duplicates`, `public-ai:check-skill-catalog`, `public-ai:check-1k-cross`, `public-ai:verdict-parse`, `public-ai:code-quality`, `public-ai:privacy`, and `public-ai:install-hooks`. Consumer `postinstall` and `prepare` scripts are not added

## Config

Consumer `package.json`:

```json
{
  "publicAiSync": {
    "source": "https://github.com/CodyTVWeber/Public-AI",
    "ref": "main",
    "target": ".public-ai",
    "paths": ["rules", "skills", "AGENTS.md"]
  }
}
```

Env (wins over `package.json`): `PUBLIC_AI_SYNC_SOURCE`, `PUBLIC_AI_SYNC_REF`, `PUBLIC_AI_SYNC_TARGET`, `PUBLIC_AI_SYNC_PATHS` (comma list), `PUBLIC_AI_SYNC_ROOT`, `PUBLIC_AI_SYNC_SKIP=1`, `PUBLIC_AI_SYNC_SKIP_HOOKS=1`.

`source` is a git URL or a local directory. Omit `paths` to take the full default list. A supplied env or `publicAiSync.paths` list is used even when every entry canonicalizes away; an empty list then fails at materialize instead of installing the defaults.

## Gitignore

The package ships `gitignore.snippet`. `npx public-ai-sync ignore` rewrites the managed block between `# public-ai-sync` and `# end public-ai-sync` from the target path. A full sync rewrites that block from the target and the links this run kept. Lines after the end marker stay. Root names are anchored (`/AGENTS.md`). Owned links and files are listed without a trailing slash so Git ignores the symlink itself, not only a real directory.

## Failures

A missing network, a failed clone, or an empty source exits non-zero and leaves the previous target folder in place.

## Manual run

```sh
npx public-ai-sync
npx public-ai-sync ignore
npx public-ai-sync lint-docs
npx public-ai-sync lint-explainer
npx public-ai-sync lint
npx public-ai-sync check-languages
npx public-ai-sync check-copies
npx public-ai-sync check-duplicates
npx public-ai-sync check-skill-catalog
npx public-ai-sync check-1k-cross
npx public-ai-sync verdict-parse
npx public-ai-sync code-quality
npx public-ai-sync privacy
npx public-ai-sync install-hooks
```
