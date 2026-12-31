# Repo issues

Shared GitHub issue fetch and analysis for intake digests and the ai-health weekly issue sweep.

| Module | Role |
| --- | --- |
| `fetch.mjs` | GitHub REST list; drops PRs unless `include_prs` |
| `analyze.mjs` | Counts, windows, stale, authors |
| `dupes.mjs` | Title Jaccard duplicate clusters (`normalizeText` `ALNUM`, [Fingerprint](../../docs/glossary.md#fingerprint)) |
| `areas.mjs` | Folder / skill / chain mentions vs a catalog |
| `window.mjs` | Calendar daily or weekly window ids |
| `digest.mjs` | One intake digest per host/repo/window |

`repo/ai-health/ai-health_issues*.mjs` re-exports these modules. Secrets stay in env (`token`, `tokenEnv`, `GITHUB_TOKEN`, or `GH_TOKEN`).
