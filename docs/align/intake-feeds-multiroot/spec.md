# Spec: multi-root and composer feeds

## Goal

One pack pass covers nested and Composer package roots without per-repo `extra_feeds_command` glue.

## Scope

1. `find-roots` / detect walk with skip dirs and optional `--roots`
2. Composer audit + outdated exporters
3. `run-feeds` loops roots, stamps `root` on each feed row
4. Reusable workflow `roots` input + tooling for discovered ecosystems
5. Fixture tests; docs and thin-caller roots advice

## Non-goals

Wiring consumer callers; Packagist network hosts in pack code; burns-baptist-church (no manifests).

## Acceptance

- AC-1: nested npm lock dirs appear as separate roots
- AC-2: composer.json/lock dirs map to `composer`
- AC-3: mixed fixtures return multiple ecosystems
- AC-4: feed rows include relative `root`
- AC-5: workflow accepts `roots` and runs per-root export
- AC-6: `repo/check-vendor-specificity.sh --all` exits 0

## Verification

system: `node --test` on exporter fixtures; workflow YAML declares `roots`; gate `repo/run-all.sh --changed origin/main`

## Constraints

ban-comments; file ≤ ~200; function ≤ ~40 (profile b); no hosted-vendor API hosts.
