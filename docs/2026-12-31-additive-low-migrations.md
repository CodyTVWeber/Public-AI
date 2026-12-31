Date: 2026-12-31

# Additive migrations as Low

owner approved 2026-12-31

The pack classifier rates a migration-only change Low when every statement is on the additive allow list and every guardrail holds. Unknown SQL is not Low.

Locked down by default: every created table enables ROW LEVEL SECURITY in the same change. A GRANT or policy that opens anon, public, or a broad role is not Low. A restricting policy can still be Low.

The one-file cap and the rollback gate are off the Low decision. A consumer risk-tiers file records an opt-in before classifier shape can lower a migration path.
