# Shipping

How an agent ships. Tier: `risk-tiers.md`. Who merges: `merge-policy.md`. When to stop: `agent-stops.md`. Proof a reviewer re-runs: `verify-change` skill.

## What you do

1. Branch from default branch; open PR into default branch
2. Validate schema and data changes on a local database before pushing
3. Search open PRs first. Task already has one → commit there. A duplicate PR for the same task → move commits onto the original and close the duplicate
4. Push feature branch; open PR with `verify-change` body; stop unless active policy lets you merge

Migration or server code change: prove on an isolated non-production preview before merge. Agent doesn't create previews or connect projects not already connected.

Hosted database changes: one CI/CD pipeline is the only applier ([hosted-database-changes](../../../shared/hosted-database-changes.md)). Separate TEST and PROD projects and credentials. One application per project. Migrations from committed files only; dashboard, API, or manual remote apply breaks the single-writer rule. After merge the pipeline applies TEST, then promotes the same commit to PROD; agents and humans do not apply.

Preview pipeline: local database proof plus a read-only drift check → host creates the preview from TEST → pipeline verifies migration versions and deployed functions → exercise the changed behavior on the preview (write down what you saw) → merge when checks and tier gates pass → pipeline backup and apply on TEST then PROD with drift checks. Only a successful isolated preview counts as pre-merge proof. Skipped, cancelled, or failed preview leaves the change unverified. Falling back to shared TEST is not proof.

Preview slots: host removes a preview when its PR closes. Default TTL is 3h since the branch's last update; repo config can override. An hourly scheduled reaper deletes expired preview branches; a push recreates the branch; the default/persistent branch is never deleted; the reaper logs each deletion (branch, PR, last update, time). When every slot is occupied, report the PRs holding them and let the owner decide.

Mock mode (optional): explicit opt-in with synthetic data and no hosted requests. Never counts as database or preview proof.

Medium and high changes (local bubble, evidence, backup, monitor): [recoverable-change](../../../shared/recoverable-change.md). Deploy and apply path for hosted databases: [hosted-database-changes](../../../shared/hosted-database-changes.md).

## What you leave alone

- Default branch: no direct pushes, no skipped hooks
- Creating hosted preview environments by hand, or connecting an unconnected project
- Pointing a preview at production via query parameter or saved browser state
- Hosted SQL, deploys, or data-apply scripts against shared TEST or PROD outside the pipeline
- Debug, discovery, or speculative changes in production
- A second writer beside the pipeline (host auto-apply on merge, laptop apply, agent apply)

Schema and code checks run locally. Hosted TEST and PROD are not sandboxes: PROD receives only a commit that already passed TEST via the pipeline. Exception: explicit, one-time directive for one named investigative action in production. Ask first; name the risk.

## Rules are not a lock

Prompt rules stop an agent that loads and follows them. They don't stop another tool, a hook bypass, the website, or an agent whose user said ship. A credential can change live data with no push. Back rules with controls, sized to profile in `merge-policy.md`:

- Change credentials only in protected pipeline environments readable by default-branch jobs; none on laptops or agents; monitoring stays read-only ([hosted-database-changes](../../../shared/hosted-database-changes.md))
- Agents authenticate as bot user, not admin. Under `conservative` and `balanced`, bot is not on default branch push allow-list
- Protect default branch: require PR, dismiss stale approvals, block force-push and deletion, apply rules to admins. Code owners cover data tree and agent-governing files
- Repo can't require these → keep write access with owner alone until the pipeline holds the credentials

A check living in the PR can be deleted by that PR. Run risk check from default branch.

## Loud check

Required check on default branch computes tier (higher of declared tier and path floor) and prints who must approve under active profile. Stays red until they have. Until forge can require a check, this is a design, not a gate.
