# Verify JWT default

JWT verification (`verify_jwt`) defaults **on** (`true`) for every edge function and serverless HTTP endpoint.

## Disable only with a hard requirement

Set `verify_jwt = false` only when a written hard requirement covers all of:

1. Names the external caller (webhook provider, cron/scheduler, unauthenticated device, or equivalent)
2. States why JWT auth cannot apply for that caller
3. Documents the compensating auth control (HMAC signature, shared-secret header, mTLS, IP allowlist plus secret, or an explicit accepted-risk rationale)

Missing any of the three → keep `verify_jwt = true`.

## Applies to

- New and changed edge / serverless handlers
- Config that toggles platform JWT checks (`verify_jwt` or an equivalent flag)

## Enforcement

- Agent judgment on every edge / serverless change
- `review-security` when that stage runs
- `setup-repo` copies this file into the target `.ai/rules/`
