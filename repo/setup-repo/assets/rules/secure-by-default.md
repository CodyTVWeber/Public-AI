# Secure by default

Every resource defaults to private: no anonymous access, and secure settings on. Access is only via an explicit whitelist (role, user, or named caller). Anonymous can do almost nothing beyond static or front-end-only pages. Public, anonymous, or otherwise exposed access is an explicit opt-in with a documented justification. Deterministic checks enforce this rather than trusting AI assurances (`shared/check-default-deny.sh` for SQL tables).

## Default

| Resource class | Default |
| --- | --- |
| Data store (table, collection, schema object) | Private; deny-by-default access (e.g. RLS / equivalent) |
| Function / job / edge or serverless handler | Authenticated; platform auth checks on |
| HTTP API / route / endpoint | Private; requires caller auth |
| Object storage / bucket / blob container | Private; no public listing or anonymous read/write |
| Other network-reachable surface | Closed until an opt-in documents exposure |

## Opt-in to public or anonymous access

Expose a resource only when a written hard requirement covers all of:

1. Names the external caller or audience (webhook provider, cron/scheduler, unauthenticated device, public marketing asset, or equivalent)
2. States why default auth or privacy cannot apply for that caller
3. Documents the compensating control (HMAC signature, shared-secret header, mTLS, signed URL with expiry, IP allowlist plus secret, or an explicit accepted-risk rationale)

Missing any of the three → keep the secure default. Applies to resources and platform toggles added or changed in product code and infra config.

## Examples (not the whole rule)

| Stack / surface | Secure default | Opt-in shape |
| --- | --- | --- |
| Edge / serverless (e.g. Supabase) | `verify_jwt = true` | `verify_jwt = false` only under the opt-in above; service-to-service opaque secrets follow the section below |
| Relational DB | Table private; RLS (or equivalent) deny-by-default | `anon` / public role only under the opt-in above |
| HTTP API | Route requires auth | Unauthenticated route only under the opt-in above |
| Object storage | Bucket / container private | Public-read or anonymous write only under the opt-in above |

Other stacks use the same default and three-part opt-in; flag names differ.

## Service-to-service Edge Functions

Service-to-service callers (`pg_cron`, `pg_net`, edge-to-edge) that send an opaque `sb_secret_…` key on the `apikey` header keep `verify_jwt = false`. The gateway rejects non-JWT `sb_secret_…` tokens when that gate is on. Opaque secret keys are the credential for this path; JWT-shaped `service_role` keys are not.

Supabase schedule-functions guidance (canonical: https://supabase.com/docs/guides/functions/schedule-functions):

> The function receives the secret key on the apikey header. To accept it, disable verify_jwt and use auth: 'secret'.

Compensating control (opt-in item 3): the function handler itself MUST validate the secret / service-role key (or equivalent auth, such as `auth: 'secret'`) before doing any work.

Functions called only by signed-in users MUST keep `verify_jwt = true`.

## Open

Just-in-time or short-lived credentials are an open idea. This file does not decide them.

## Enforcement

- Agent judgment on every resource that can be reached without auth
- `shared/check-default-deny.sh` on SQL that creates tables, disables row security, or grants to anon or public
- `review-security` when that stage runs
- `setup-repo` copies this file into the target `.ai/rules/`
