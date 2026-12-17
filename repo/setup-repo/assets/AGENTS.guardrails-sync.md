<!-- ai-guardrails:begin -->
## AI guardrails

Installed by npm devDependency `public-ai-sync`. Source lands in gitignored `.public-ai/`; boot paths are linked at the repo root. Re-run: `npm run public-ai:sync`. CI must `npm ci` first so those links exist.

A request to make a change runs align, plan, implement, review, verify, watch, deploy, monitor (`apirvwdm`). A named shorter chain runs instead.

### Installed

- Rules: `rules/` (symlink)
- Analyzer, size gate, and git-command scanner: `repo/setup-repo/assets/scripts/`
- Docs lint: `shared/lint-docs.sh`
- DB outcome tests: `shared/check-db-outcome.sh`
- Git hooks: Husky keeps `.husky/` (sync writes a marked block in `.husky/pre-commit` and `.husky/pre-push`; skip with `PUBLIC_AI_SYNC_SKIP_HOOKS=1`). Consumer without Husky: `repo/install-hooks.sh` writes privacy, language, skill-catalog, and size hooks
- Agent hooks follow the vendor settings file (Claude: `.claude/settings.json`) when it is a pack link; a real settings file stays
- CI: `.github/workflows/ai-guardrails.yml` from `repo/setup-repo/assets/ci/github-ai-guardrails-npm.yml`

### Thresholds

| Check | Warn | Error |
|---|---|---|
| File size (only when a change grows the file) | 200 lines | 400 lines |
| Function length | 40 lines of logic | 80 lines |
| Parameters | 3 | 4 |
| Nesting depth | 3 | 4 |
| Branch size | 600 changed lines | 1200 changed lines; docs and repo-support files omitted |
| Commit subject | | 72 characters |

- Findings count only on lines the change touches
- Hard branch size omits documentation and repo-support files (AI setup, lint and guard scripts). The warning still counts them
- `.mr-size` `repo_type` selects the branch-size mode. `documentation` and `risk-based` turn the hard block off. Absent or `standard` keeps the budgets above. Detail: `.ai/rules/small-mrs.md`
- Linked `.func-size` `size: b` is warn 20 / error 40. Linked `.mr-size` `risk: low` or `none` turns size hard caps advisory. Omit both from `publicAiSync.paths` to keep product floors (hard size; profile `a` = 40/80)
- Tune: `CC_*`, `MR_SIZE_*`, `FILE_*` env vars. `repo/setup-repo/assets/scripts/code-quality-check.sh -h` lists them
- Blocked commit or push → fix or split. Never bypass

### Skills

Pack skills: gitignored `skills/`, with per-skill links at `.agents/skills/`, `.claude/skills/`, and `.cursor/skills/`. Product skills: `.ai/skills/` (real files stay)

### Re-run

`npm run public-ai:sync`
<!-- ai-guardrails:end -->
