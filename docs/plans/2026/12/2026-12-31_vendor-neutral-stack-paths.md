# Plan: Vendor-neutral stack paths

**Date:** 2026-12-31
**Branch:** `cursor/vendor-neutral-baas-config-c7bc`
**Status:** Ready for review

## Goal

Remove BaaS and foreign-CI allowlist entries by making pack detectors read consumer `.ai/stack-paths.json` and by rewriting Current docs/fixtures to generic defaults.

## Done when

- Allow entries `baas-*`, `ci-path-classifiers`, and `plans-record-past-stacks` are gone
- GitHub/GitLab forge allows remain
- `repo/check-vendor-specificity.sh --all` exits 0
- Consumers document their product dirs in `.ai/stack-paths.json`
