# public-ai-sync

NPM **dev dependency** that installs this pack's AI environment into a consuming repo: rules, skills, agent entry files, agent hooks, scripts (lint, guard, privacy, git hooks), and code-quality runners. Installed globally, `public-ai-user` links skills and installs user rules into the home directory.

## Install

```sh
npm install --save-dev public-ai-sync
```

`postinstall` and `prepare` fetch the source, replace the target folder, link boot paths at the consumer root, rewrite the managed `.gitignore` block, install git hooks when the consumer is a git repo, and add `public-ai:*` npm scripts.

Default target: `.public-ai/`
Default source: `https://github.com/CodyTVWeber/Public-AI`
Default paths: `rules`, `skills`, `AI-setup`, `AGENTS.md`, `shared`, `repo`, `understand`, `PRIVACY.md`, `.func-size`, `.mr-size`, `scripts`, the neutral dir, plus each vendor row's entry file and config dir ([Vendors](#vendors))

Install is not a full consumer setup. Linked files are gitignored. CI, linter ignore lists, and size floors still need the steps in **Wire a consumer**.

## User home

```sh
npm install -g public-ai-sync
public-ai-user
public-ai-user --check
```

A global install skips the consumer sync. `public-ai-user` links every skill into `~/.agents/skills`, `~/.claude/skills`, `~/.cursor/skills`, and `~/.grok/skills`. It writes `repo/ai-setup/AGENTS.md` as the generated file `~/.claude/rules/public-ai.md` (Claude Code loads `~/.claude/rules` at session start) and as `~/.gemini/AGENTS.md`, with the `shared/` links rewritten to absolute paths in the pack. It links `GEMINI.md` into `~/.gemini`. A user `~/.claude/CLAUDE.md` is never touched. `--check` prints the plan, refreshes the cached pack (`~/.public-ai/src`) when it is behind main, and writes no home links. A second run refreshes the links and regenerates the rules files, so rerun it after a pack edit. Inside a checkout of this pack, the links point at that checkout. Otherwise the command clones the pack into `~/.public-ai/src` and links that tree. `PUBLIC_AI_DIR` selects a checkout. `--home DIR` selects the directory that receives the links. Detail: [Agent setup](../../repo/ai-setup/README.md). A skill's `products: [claude, cursor, agents, grok]` frontmatter limits which skill roots receive its link; absent means all. `products: [grok]` gets no consumer-repo link, since consumer repos have no `.grok` skill root; only `public-ai-user` links `~/.grok/skills`.

### Cloud VM without a consumer `package.json`

Docs and static-site checkouts often skip npm. Skills still need to resolve:

1. Run [setup-repo bootstrap](../../repo/setup-repo/README.md#cloud-vm-without-npm) in the VM startup hook against the workspace (writes `.ai/verify.json` with a pipeline `profile`, links skills from a pack checkout).
2. Or bake a global `public-ai-user` into the VM image so home skill links exist for every workspace without `npm ci` in the repo.

Prefer those over inventing a stub `package.json` only to run `public-ai-sync`.

- Entries in the home that are not from this pack are reported `kept` and never deleted: your own skill dirs, files, and links to other folders. A dir named like a shipped skill stays a `conflict`: rename it
- Links into another checkout of this pack, for names this pack does not ship, are removed
- Global install skips the consumer sync (`npm_config_global`); `PUBLIC_AI_SYNC_SKIP` is not needed
- Expired company mirror login (for example CodeArtifact): `npm install -g public-ai-sync --registry=https://registry.npmjs.org/`
- The global bin lives under the active mise or nvm Node version. After switching versions, reinstall
- Skill precedence: a personal skill in `~/.claude/skills` wins over a project skill of the same name ([skills](https://code.claude.com/docs/en/skills)). Detail: [Repo and user skills](../../repo/ai-setup/README.md#repo-and-user-skills)

## Wire a consumer

Empty git repo with a `package.json`:

1. `npm install --save-dev public-ai-sync`
2. Confirm `.public-ai/` is filled and root links exist (`rules`, `skills`, `shared`, `repo`, `.claude/settings.json`, `.agents/skills/<name>`, `.claude/skills/<name>`, `.cursor/skills/<name>`)
3. Copy [github-ai-guardrails-npm.yml](../../repo/setup-repo/assets/ci/github-ai-guardrails-npm.yml) (or the GitLab sibling) into the consumer CI. The job **must** `npm ci` before any linked script; those paths are gitignored
4. Git hooks: a consumer without `.husky/` and without `core.hooksPath` gets `repo/install-hooks.sh`. A consumer with `.husky/` gets a marked `# public-ai-sync` block in `.husky/pre-commit` and `.husky/pre-push` (skip with `PUBLIC_AI_SYNC_SKIP_HOOKS=1`)
5. Ignore synced trees in the product linter / formatter / test runner: `.public-ai/**`, `skills/**`, `rules/**`, `AI-setup/**`, `scripts/lint/**`, `repo/guard/**`, `scripts/tests/**`, `.agents/skills/**`, `.claude/skills/**`, `.cursor/skills/**`
6. JS/TS: import `cleanCodeRules` from `repo/setup-repo/assets/lint/eslint.clean-code.js` (exists after `npm ci`). Spread into a flat-config entry; relax for tests
7. `AGENTS.md`: linked when the name is free. A real consumer `AGENTS.md` keeps its own text and gains the marked [AGENTS.guardrails-sync.md](../../repo/setup-repo/assets/AGENTS.guardrails-sync.md) section (`<!-- ai-guardrails:begin -->` … `<!-- ai-guardrails:end -->`). Missing `CLAUDE.md` and `GEMINI.md` become `@AGENTS.md` redirects
8. Commit `.cursor/hooks.json` and every `.cursor/hooks/public-ai-gate*.mjs`. The entry imports the siblings. They are real files. The managed gitignore block does not list them. Re-run sync to refresh a file that still contains `PUBLIC_AI_GATE_INSTALL`

### Defaults to omit or keep

| Path | Default in this pack | Consumer that wants hard product floors |
| --- | --- | --- |
| `.mr-size` | `risk: low` or `none` → size hard caps become advisory | Omit from `publicAiSync.paths` (leave unlinked) |
| `.func-size` | `size: b` → function warn 20 / error 40 | Omit; keep profile `a` (40/80) or `c` (50/100) via env / own file |
| `AGENTS.md`, vendor entry files | Whole-file link when the name is free | A real file stays; `AGENTS.md` gets the marked guardrails section; vendor entry files are left as-is |
| `PRIVACY.md`, `scripts/check-privacy.sh` | Privacy grep for this public pack | Omit from `publicAiSync.paths` (not in the required core set) or leave unhooked on a private product repo |
| `repo/install-hooks.sh` | Privacy + language (Bash/JS only) + skill-catalog + size | `.husky/` present: marked hook block instead of this script. `core.hooksPath` set: skip. `PUBLIC_AI_SYNC_SKIP_HOOKS=1`: skip. Language check fails on Python and other languages |

`scripts/`, the neutral dir, and each vendor config dir merge as real directories: each child is linked; a real child file stays. Other default paths link as a whole, or stay if a real file or directory already occupies the name.

### Already has files

- Real `AGENTS.md`: the marked guardrails section is inserted or refreshed; the rest of the file stays
- Real vendor entry files and `.claude/settings.json`: left in place
- Real `.husky/pre-commit` and `.husky/pre-push`: the marked Public-AI block is inserted or refreshed; the rest of each file stays
- `.ai/rules` is linked next to a real `.ai`
- `.claude` links to `.ai` only when the name is free. This pack ships `.claude/settings.json`, so `.claude` stays a real dir and gets no whole-dir `skills` link; each pack skill is a relative symlink at `.claude/skills/<name>` (and `.agents/skills/<name>`, `.cursor/skills/<name>`) onto `.public-ai/skills/<name>`. A real child file or folder the consumer owns is never replaced
- Tracked `repo/install-hooks.sh` that is not a pack link runs as-is when `.husky/` is absent
- Product skills stay in `.ai/skills/`; pack skills live at gitignored `skills/` plus the per-skill vendor links above

## What install does

1. Copy the default paths into the target folder (atomic replace: staging, then swap). Each `SKILL.md` is a real file: a source symlink is resolved, and a dangling link whose sibling `*.md` holds the body is filled from that sibling. Never a `/tmp` symlink
2. Create relative symlinks at the consumer root so agent hooks (project-dir-relative commands) resolve. The neutral dir, vendor config dirs, and `scripts/` stay real directories; each child is linked (the `skills` child of a vendor dir is skipped). `AGENTS.md`, vendor entry files, `PRIVACY.md`, `rules`, `skills`, `AI-setup`, `.func-size`, and `.mr-size` link as a whole when those names are free. An existing non-link file is left in place
3. For every skill in `.public-ai/skills/<name>`, create a relative symlink at `.agents/skills/<name>`, `.claude/skills/<name>`, and `.cursor/skills/<name>`. Owned links are recorded in `.public-ai/.wired` so a later sync prunes stale ones
4. Gitignore the target and every link this package created
5. Run `repo/install-hooks.sh` when that script is present **and** the consumer has no `.husky/` directory and no `core.hooksPath`. When `.husky/` is present, write the marked Public-AI block into `.husky/pre-commit` and `.husky/pre-push`. A consumer that is not a git repo, or that already has a foreign hook plus a `.bak`, does not fail the install
6. Add `public-ai:*` npm scripts when those names are free: `public-ai:sync` (manual re-run), `public-ai:lint-docs`, `public-ai:lint-explainer`, `public-ai:lint`, `public-ai:check-languages`, `public-ai:check-copies`, `public-ai:check-duplicates`, `public-ai:check-skill-catalog`, `public-ai:check-1k-cross`, `public-ai:verdict-parse`, `public-ai:code-quality`, `public-ai:privacy`, and `public-ai:install-hooks`. Consumer `postinstall` and `prepare` scripts are not added

## Vendors

One table, `DEFAULT_VENDORS` in `lib/vendors.mjs`, names every agent-specific file. Code reads rows; adding an agent is a row, never code.

| Field | Meaning |
| --- | --- |
| `name` | Key. A row with a default name overrides that default |
| `entry` | Root file that only redirects to `AGENTS.md`. Linked as a whole |
| `dir` | Optional agent config dir (hooks, settings). Merged as a real dir |
| `neutralLink` | `true`: when `dir` differs from the neutral dir, link `dir` to the neutral dir if the name is free |
| `what` | One-line note |

| Default row | `entry` | `dir` | `neutralLink` |
| --- | --- | --- | --- |
| `claude` | `CLAUDE.md` | `.claude` | `true` |
| `gemini` | `GEMINI.md` | none | none |

- Neutral dir (`neutralDir`, default `.ai`): vendor-free dir that holds rules and skills in the source. A vendor row with `neutralLink` links its `dir` to it when the name is free. Vendor settings and hooks (`.claude/settings.json`) live in the vendor dir, which then stays real
- Required core paths (`AGENTS.md`, `skills`, `shared`, `repo`, `understand`, plus each vendor `entry` and `dir`) are always included next to an explicit `paths` list. Set `strictPaths: true` (or `PUBLIC_AI_SYNC_STRICT_PATHS=1`) to use the list as given. Set `vendors: false` (or `PUBLIC_AI_SYNC_VENDORS=false`) to omit vendor entry files, vendor dirs, and `.agents` / `.claude` / `.cursor` skill links. A warning on stderr names paths that were added or that canonicalized away
- Merge dirs always include every row's `dir`
- Extend: `publicAiSync.vendors` array, or env `PUBLIC_AI_SYNC_VENDORS` (JSON array, wins)

```json
{
  "publicAiSync": {
    "neutralDir": ".ai",
    "vendors": [{ "name": "acme", "entry": "ACME.md", "dir": ".acme", "what": "Acme redirect" }]
  }
}
```

## Config

Consumer `package.json`:

```json
{
  "publicAiSync": {
    "source": "https://github.com/CodyTVWeber/Public-AI",
    "ref": "main",
    "target": ".public-ai",
    "paths": ["rules", "skills", "AGENTS.md"],
    "strictPaths": false
  }
}
```

Env (wins over `package.json`): `PUBLIC_AI_SYNC_SOURCE`, `PUBLIC_AI_SYNC_REF`, `PUBLIC_AI_SYNC_TARGET`, `PUBLIC_AI_SYNC_PATHS` (comma list), `PUBLIC_AI_SYNC_VENDORS` (JSON array, or `false`), `PUBLIC_AI_SYNC_NEUTRAL_DIR`, `PUBLIC_AI_SYNC_ROOT`, `PUBLIC_AI_SYNC_SKIP=1`, `PUBLIC_AI_SYNC_SKIP_HOOKS=1`, `PUBLIC_AI_SYNC_STRICT_PATHS=1`.

`source` is a git URL or a local directory. Omit `paths` to take the full default list. An explicit env or `publicAiSync.paths` list is merged with the required core set unless `strictPaths` is on. With `strictPaths`, the list is used as given; if every entry canonicalizes away, materialize fails and the target folder stays.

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
