# Pull adapters

Detectors that read a pulled JSONL feed and append `.ai/intake/signals.jsonl`. Consumers supply the command that produces the feed (registry outdated, advisory export, log window). The pack never hard-codes vendor API hosts.

| Detector | Source | Admits when | Tier |
| --- | --- | --- | --- |
| [detect-advisories.mjs](../intake-vuln/scripts/detect-advisories.mjs) | `vuln` | `id`/`identifier` and `package` set | `pull` |
| [detect-outdated.mjs](../intake-deps/scripts/detect-outdated.mjs) | `deps` | `package`/`name` and `wanted`/`actual`/`current` set | `pull` |
| [detect-window.mjs](../intake-logs/scripts/detect-window.mjs) | `logs` | windowed error/warn/job-fail groups | `parse` |

## Advisory row

```json
{"id":"adv-example","package":"example-lib","advisory":"fixed upstream","root":".","occurred_at":"2026-01-04T00:00:00Z"}
```

Map a registry audit or OSV export into this shape in the consumer. Drop rows that lack an identifier or package. Multi-root exports set `root` to the relative package directory.

## Outdated row

```json
{"package":"example-lib","current":"old","wanted":"newer","root":"tools/web","occurred_at":"2026-01-04T00:00:00Z"}
```

Map a package-manager outdated report into this shape. `wanted` wins over `actual` and `current` for `payload.actual`.

## Logs

`detect-window.mjs` is the logs pull contract. Feed it JSONL lines with `level`, `message`, and optional `service` / stamp fields. Use `--production-read false` when the consumer must not read live logs.

## Package-manager exporters

Pack exporters under `exporters/` map tool JSON to the rows above:

| Tool output | Exporter |
| --- | --- |
| `npm audit --json` / `pnpm audit --json` / `yarn npm audit --json` | `export-npm-audit.mjs` |
| `npm outdated --json` | `export-npm-outdated.mjs` |
| `pnpm outdated --format json` | `export-pnpm-outdated.mjs` |
| `yarn outdated --json` | `export-yarn-outdated.mjs` |
| `pip list --outdated --format=json` | `export-pip-outdated.mjs` |
| `uv pip list --outdated --format json` | `export-uv-outdated.mjs` |
| `composer audit --format=json` | `export-composer-audit.mjs` |
| `composer outdated --format=json` | `export-composer-outdated.mjs` |
| `code-quality-check.sh` JSON | `export-quality-findings.mjs` → clean-code rows |

`find-roots.mjs` walks the checkout (skips `node_modules` / `vendor` / `.venv` / `dist`) and returns every package root. `detect-ecosystem.mjs` classifies one directory as `npm` / `pnpm` / `yarn` / `uv` / `pip` / `composer` / `none`. `run-feeds.mjs` exports each root and stamps `root` on every feed row.

Consumer config template: [assets/config.consumer.json](../assets/config.consumer.json). Copy to `.ai/intake/config.json` in the consumer (runtime path) or pass `config_path` to the reusable workflow. Thin caller: [intake-feeds-caller](intake-feeds-caller.md).

## With intake-pull

```sh
node development/intake/scripts/intake-pull.mjs --source vuln --root . -- \
  node development/intake/intake-vuln/scripts/detect-advisories.mjs
```

The consumer wraps its export command so stdout is one of the row shapes above, or pipes that export into the detector via `--input`.
