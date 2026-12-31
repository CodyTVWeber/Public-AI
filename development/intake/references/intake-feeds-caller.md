# Thin intake-feeds caller

Copy [assets/config.consumer.json](../assets/config.consumer.json) to `.ai/intake/config.json` (gitignored runtime path, or keep the pack path and pass `config_path`). Drop in [github-intake-feeds.yml](../../../repo/setup-repo/assets/ci/github-intake-feeds.yml) (or the Public-AI schedule caller `.github/workflows/intake-feeds-schedule.yml`).

```yaml
name: intake-feeds

on:
  schedule:
    - cron: '15 14 * * *'
  workflow_dispatch:

permissions:
  contents: read

jobs:
  feeds:
    uses: CodyTVWeber/Public-AI/.github/workflows/intake-feeds.yml@main
    with:
      config_path: .ai/intake/config.json
      pack_ref: main
```

Optional inputs: `roots` (comma-separated package dirs; omit to discover all), `extra_feeds_command`, `measure_command`, `pack_repository` (default `CodyTVWeber/Public-AI`). Permissions stay `contents: read`. No secrets. Row shapes: [pull-adapters](pull-adapters.md).

## Roots advice

| Repo | Advice |
| --- | --- |
| tech-learning | Omit `roots` (nested npm apps + `tools/anki` pip). |
| WeberFamily | Prefer `roots: _System/value-scorer/placement,_System/value-scorer/tools` to skip incidental Logs package trees. |
| NothingHiddenMinistry | Omit `roots` (composer at `.` plus `scripts/deployed-check` pip). |
| NothingHiddenMinistryChildTheme | Omit `roots` (same shape as NothingHiddenMinistry). |
| Private-AI | Omit `roots`, or set `tools/habitica-todos,localvoice,trail-life-recon` to pin the three package dirs. |
