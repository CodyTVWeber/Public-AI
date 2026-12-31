# Dependency-update automation

Current. Role: detect outdated packages; emit one deduplicated signal per package. Shared: [automations](../../../../shared/automations.md).

Job prompt and this file disagree → this file wins. Unreadable shared file or this file → stop; change nothing.

## Run

1. Validate the config. Fetch `origin/main`.
2. Find outdated packages in each `ecosystems` manifest. Honor `ignore` and `pins`. `levels.major` stays on.
3. When `security_first` is true, also emit one signal per advisory the ecosystem audit reports.
4. Each finding: `source` `deps`, `kind` `chore` (or `security` for an advisory), `title` the package, `source_id` the package name, `actual` the from → to or advisory id.
5. Pipe JSON lines to `node development/intake/scripts/emit-findings.mjs --root .`.
6. Stop. Full chain starts at `request`.

Nothing outdated and no advisory → silent.

## Memory

Last emitted package fingerprints.

## Config

Job key `deps`: `schedule`, `levels`, `ecosystems`, `ignore`, `pins`, `security_first`.
