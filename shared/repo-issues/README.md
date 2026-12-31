# Repo issues

Host-generic issue fetch and window digests. Intake (`intake-repo-issues`) and health sweeps share these modules.

| Module | Role |
| --- | --- |
| `normalize.mjs` | Map host payloads to one issue shape; drop PRs unless asked |
| `window.mjs` | Daily or weekly window id and bounds |
| `digest.mjs` | One digest per host/repo/window: counts, trend, themes, duplicates, stale, hotspot overlap |
| `fetch-github.mjs` | GitHub REST list (token from env name, never from config values) |
| `fetch-gitlab.mjs` | Same call shape; not implemented |

No secrets in repo config. Callers pass `token` or `tokenEnv`.
