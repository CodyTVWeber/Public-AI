# Stack paths (consumer config)

Public-AI detectors stay vendor-neutral. A consumer that uses product-specific directories lists them in `.ai/stack-paths.json`. Absent file → pack defaults only.

## File

Path: `.ai/stack-paths.json` (repo root of the consumer).

```json
{
  "migrationDirs": ["db/migrations", "db/migrate", "prisma/migrations"],
  "edgeGlobs": ["edge-functions/*", "*/edge-functions/*"],
  "migrationHistoryTable": "schema_migrations",
  "supportPathGlobs": [".github/*", ".gitlab/*"],
  "ciFiles": [["gitlab", ".gitlab-ci.yml"]],
  "protectedPathGlobs": [".github/*", ".githooks/*", "AGENTS.md"],
  "fastTrackAllowGlobs": ["**/docs/**", "**/locales/**", "**/config/**/*.json"],
  "fastTrackDenyGlobs": ["**/package-lock.json", "**/migrations/**"],
  "fastTrackMaxLines": 40,
  "designSystemPathGlobs": ["**/design-system/**", "**/tokens/**", "**/theme/**", "**/.ai/ui/**"]
}
```

| Key | Used by | Default |
| --- | --- | --- |
| `migrationDirs` | `shared/check-db-outcome` | `db/migrations`, `db/migrate`, `prisma/migrations` |
| `edgeGlobs` | forge `diff-scope` edge platter | `edge-functions/*`, `*/edge-functions/*` |
| `migrationHistoryTable` | verify-change database proof wording | `schema_migrations` |
| `supportPathGlobs` | MR size / risk path class “support” | `.github/*`, `.gitlab/*` |
| `ciFiles` | setup-repo CI detection | GitLab CI yml only |
| `protectedPathGlobs` | `classify-tier.sh` always-high surfaces; fast-track deny base | CI, hooks, agent rules, auth, secrets |
| `fastTrackAllowGlobs` | `fast-track.sh` allowlist | docs, locales/i18n/copy, config values, markdown |
| `fastTrackDenyGlobs` | `fast-track.sh` deny extras beyond protected | manifests, lockfiles, migrations |
| `fastTrackMaxLines` | `fast-track.sh` diff line cap | `40` |
| `designSystemPathGlobs` | `shared/check-design-tokens` allow paths for raw tokens ([ui](../development/shared/ui/ui.md)) | `**/design-system/**`, design-system files, `**/tokens/**`, `**/theme/**`, `**/.ai/ui/**` |

Replace or extend arrays to match the consumer tree. Do not put product names into Public-AI pack files; keep them in this consumer config (or in adapters).

Named CI suites (coverage paths per suite) live beside this file in `.ai/suites.json`. Fail-safe selection reuses `protectedPathGlobs`, `supportPathGlobs`, and `ciFiles`, plus lockfile and dependency-manifest globs (migrations stay suite-mapped, not fail-safe): [tests](tests.md#change-aware-selection), `shared/select-suites.mjs`.

## Loader

`shared/stack-paths.mjs` (`loadStackPaths(root)`).
