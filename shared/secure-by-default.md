# Secure by default

Security first, not last. AI finds and exploits holes, so every shipped surface starts locked down and closed by default. Design security in from the first step; never a final pass.

Every resource defaults to private: no anonymous access, and secure settings on. Access is only via an explicit whitelist (role, user, or named caller). Anonymous can do almost nothing beyond static or front-end-only pages. Public, anonymous, or otherwise exposed access is an explicit opt-in with a documented justification. Deterministic checks enforce this rather than trusting AI assurances (`shared/check-default-deny.sh` for SQL tables).

## Default

| Resource class | Default |
| --- | --- |
| Data store (table, collection, schema object) | Private; deny-by-default access (e.g. RLS / equivalent). Tables: row security on; no policies until a justified one is added |
| Function / job / edge or serverless handler | Authenticated; platform auth checks on |
| HTTP API / route / endpoint | Private; requires caller auth |
| Object storage / bucket / blob container | Private; no public listing or anonymous read/write |
| Network port / listener | Closed |
| Token / key / service account | Least privilege: narrowest scope, shortest life the stack allows |
| Other network-reachable surface | Closed until an opt-in documents exposure |

## Opt-in to public or anonymous access

Expose a resource only when a written hard requirement covers all of:

1. Names the external caller or audience (webhook provider, cron/scheduler, unauthenticated device, public marketing asset, or equivalent)
2. States why default auth or privacy cannot apply for that caller
3. Documents the compensating control (HMAC signature, shared-secret header, mTLS, signed URL with expiry, IP allowlist plus secret, or an explicit accepted-risk rationale)

Missing any of the three → keep the secure default. Applies to resources and platform toggles added or changed in product code and infra config.

## Opening

Open only the absolute minimum needed to make it work. Each opening carries the three-part opt-in above.

Temporary short-lived access (signed or expiring URLs, short-lived credentials) is fine when the audience and expiry match the need. Prefer it over a lasting public or anonymous grant.

Ship each opening as its own small reversible step with a named rollback ([graceful-change](graceful-change.md)).

Risk: [risk-tiers](../repo/ai-risk/rules/risk-tiers.md) (`scripts/classify-tier.sh`). A PR takes the highest tier it touches. Protected paths (CI, hooks, agent rules, auth and access control, secret storage) stay high. Diff-shape high is destructive or tightening: drop, rename, NOT NULL, stricter constraint, data rewrite. Unknown shape falls back to the path tier. Raise the tier when the diff warrants it.

## Replacing protection

When replacing an access policy or other protection: create the new protection first, migrate callers, then drop the old. Never a window with no protection. Same expand → migrate → contract shape as [graceful-change](graceful-change.md). A brief deliberate opening is an explicit exception only, and still needs the three-part opt-in above.

## Policy surfaces

A policy change reviews every surface it touches: tables, views, object storage, and derived or analytics schemas. Views do not enforce row policies: lock their grants. Revoke privileges that bypass row-level security from client roles. A policy's declared roles must match its intent; a role check without an identity check is not access control.

## Examples (not the whole rule)

| Stack / surface | Secure default | Opt-in shape |
| --- | --- | --- |
| Edge / serverless handler | Platform JWT (or equivalent) gate on | Gate off only under the opt-in above; service-to-service opaque secrets follow the section below |
| Relational DB | Table private; row security on; zero policies | `anon` / public role, policy, or grant only under the opt-in above |
| HTTP API | Route requires auth | Unauthenticated route only under the opt-in above |
| Object storage | Bucket / container private | Public-read or anonymous write only under the opt-in above |
| Network port / listener | Closed | Open only under the opt-in above |
| Token / key / service account | Narrowest scope; shortest life the stack allows | Broader scope or longer life only under the opt-in above |

Other stacks use the same default and three-part opt-in; flag names differ. Consumers record product-specific flag names in `.ai/stack-paths.json` docs or adapters, not in this pack rule.

## Service-to-service Edge Functions

Service-to-service callers (`pg_cron`, `pg_net`, edge-to-edge) that send an opaque non-JWT secret on the platform API key header keep the platform JWT gate off (`verify_jwt = false` or the stack's equivalent). Gateways that reject non-JWT tokens when that gate is on require this shape. Opaque secret keys are the credential for this path; JWT-shaped service-role keys are not.

Platform schedule/docs commonly state (paraphrase; stacks differ):

> The function receives the secret key on the API key header. To accept it, disable the platform JWT gate and validate the secret in the handler (for example `auth: 'secret'`).

Compensating control (opt-in item 3): the function handler itself MUST validate the secret / service-role key (or equivalent auth, such as `auth: 'secret'`) before doing any work.

Functions called only by signed-in users MUST keep the platform JWT gate on (`verify_jwt = true` or equivalent).

## Enforcement

- Agent judgment on every resource that can be reached without auth
- `shared/check-default-deny.sh` on SQL that creates tables, disables row security, or grants to anon or public
- `review-security` when that stage runs
- `setup-repo` copies this file into the target `.ai/rules/`
