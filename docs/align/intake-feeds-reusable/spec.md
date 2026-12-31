# Spec: reusable intake-feeds

## Goal

One pack workflow and exporters so each consumer repo adds only a thin caller.

## Scope

1. Exporters: npm/pnpm/yarn audit+outdated; uv/pip outdated (+ advisory when available)
2. Ecosystem detect script
3. Consumer config template under `.ai/intake/`
4. Reusable `.github/workflows/intake-feeds.yml` (`workflow_call`)
5. Public-AI thin caller workflow
6. Docs in `AGENTS.md`/`rules/` and intake references only for Current text

## Non-goals

Wiring the six other consumer repos; Composer exporters (caller `extra_feeds_command` for now); PROD log exporters.

## Acceptance

- AC-1: npm audit JSON → advisories JSONL via pack exporter
- AC-2: npm outdated JSON → outdated JSONL
- AC-3: pnpm/yarn/uv/pip exporters accept their JSON/text shapes
- AC-4: detect-ecosystem reports npm|pnpm|yarn|uv|pip|none from lock/manifest files
- AC-5: reusable workflow runs export → intake-run → uploads `intake-signals`
- AC-6: Public-AI thin caller invokes the reusable workflow
- AC-7: `repo/check-vendor-specificity.sh --all` exits 0

## Verification

system: node --test on exporters; workflow YAML present with `workflow_call`; gate `repo/run-all.sh --changed origin/main`

## Constraints

ban-comments; file ≤ ~200; function ≤ ~40 (profile b); no hosted-vendor API hosts.
