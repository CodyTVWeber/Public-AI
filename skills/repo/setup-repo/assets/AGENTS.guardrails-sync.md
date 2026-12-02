<!-- ai-guardrails:begin -->
## AI guardrails

Installed by npm devDependency `public-ai-sync`. Source lands in gitignored `.public-ai/`; boot paths are linked at the repo root. Re-run: `npm run public-ai:sync`. CI must `npm ci` first so those links exist.

### Installed

- Rules: `rules/` (symlink) and `.claude/rules` when that child is linked
- Analyzer, size gate, and git-command scanner: `skills/repo/setup-repo/assets/scripts/`
- Docs lint: `scripts/lint/lint-docs.sh`
- DB outcome tests: `scripts/lint/check-db-outcome.sh`
- Git hooks: Husky keeps `.husky/` (sync skips `install-hooks.sh` when `.husky/` or `core.hooksPath` is set). Consumer without Husky: `scripts/install-hooks.sh` writes privacy, language, skill-catalog, and size hooks
- Claude Code hooks follow `.claude/settings.json` when that file is a pack link; a real settings file stays
- CI: `.github/workflows/ai-guardrails.yml` from `skills/repo/setup-repo/assets/ci/github-ai-guardrails-npm.yml`

### Thresholds

| Check | Warn | Error |
|---|---|---|
| File size (only when a change grows the file) | 200 lines | 400 lines |
| Function length | 40 lines of logic | 80 lines |
| Parameters | 3 | 4 |
| Nesting depth | 3 | 4 |
| Branch size | 400 changed lines | 800 changed lines; docs and repo-support files omitted |
| Commit subject | | 72 characters |

- Findings count only on lines the change touches
- Hard branch size omits documentation and repo-support files (AI setup, lint and guard scripts). The warning still counts them
- Linked `.func-size` `size: b` is warn 20 / error 40. Linked `.mr-size` `risk: low` turns size hard caps advisory. Omit both from `publicAiSync.paths` to keep product floors (hard size; profile `a` = 40/80)
- Tune: `CC_*`, `MR_SIZE_*`, `FILE_*` env vars. `skills/repo/setup-repo/assets/scripts/code-quality-check.sh -h` lists them
- Blocked commit or push → fix or split. Never bypass

### Skills

Pack skills: gitignored `skills/`. Product skills: `.claude/skills/` (real files stay)

### Re-run

`npm run public-ai:sync`
<!-- ai-guardrails:end -->
