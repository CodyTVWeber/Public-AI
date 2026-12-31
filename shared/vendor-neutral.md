# Vendor-neutral pack

Public-AI stays product-agnostic. Hosting, data stores, payments, messaging, analytics, auth, CDN, and CI product names belong in consumer repos as adapters. This pack ships generic contracts, inputs, and secrets.

## Floor

| In the pack | In the consumer |
| --- | --- |
| Generic stage names and JSON contracts | Vendor SDKs, API hosts, and CLI waits |
| `DEPLOY_TOKEN`, `HEALTH_TOKEN`, similar generic secrets | Vendor-prefixed env names mapped at the call site |
| Forge-neutral PR/MR wording where possible | Product-specific project refs, site names, org URLs |
| Default stack paths (`db/migrations`, `edge-functions`) | Product dirs listed in `.ai/stack-paths.json` |

Related: [agent-neutral-names](agent-neutral-names.md), [stack-paths](stack-paths.md).

## Check

`repo/check-vendor-specificity.sh` fails when tracked text matches `repo/vendor-patterns.json`.

| Category | Blocks |
| --- | --- |
| `vendor-name` | Hosting, BaaS, payments, messaging, analytics, auth, data, CDN, unsupported CI SaaS |
| `vendor-api` | Vendor API hostnames and URL patterns |
| `vendor-secret` | Vendor-prefixed secret or env names |
| `vendor-sdk` | Vendor SDK or package imports |
| `project-id` | Consumer product or repo identifiers |

The patterns file is the only place vendor names may appear; the scan excludes it. Historical plan docs under `docs/plans/` are skipped (`skipPath`).

## Allowlist

Keep it small. Prefer rewriting to a generic term or moving product paths into `.ai/stack-paths.json`.

| Mechanism | Shape |
| --- | --- |
| Config `allow` entry | `path` regex, optional `rules`, required `reason` |
| Inline marker | `vendor-allow: <rule-id> — <reason>` on the same line |

Supported forges for pack helpers: GitHub (Actions) and GitLab (PR/MR). Those names are allowlisted pack-wide.

## Enforcement

- Local: `repo/check-vendor-specificity.sh --staged` (pre-commit), `--all` or `--range` (pre-push / hand)
- CI: `.github/workflows/privacy.yml` runs `--all` on every pull request and push to main
- Agents: never add an allow entry to silence a hit; rewrite or stop and ask
