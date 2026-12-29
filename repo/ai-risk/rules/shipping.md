# Shipping

How an agent ships. Tier: `risk-tiers.md`. Who merges: `merge-policy.md`. When to stop: `agent-stops.md`. Proof a reviewer re-runs: `verify-change` skill.

## What you do

1. Branch from default branch; open PR into default branch
2. Validate schema and data changes on a local database before pushing
3. Search open PRs first. Task already has one → commit there
4. Push feature branch; open PR with `verify-change` body; stop unless active policy lets you merge

Migration or server code change: prove on an isolated non-production preview before merge. Agent doesn't create previews or connect projects not already connected.

Test and prod use separate database projects and separate credentials. One application per project. Migrations apply from committed files only; dashboard, API, or manual remote applies break the single-writer rule.

Preview pipeline: local database proof plus a read-only drift check → vendor creates the preview from test → pipeline verifies migration versions and deployed functions → exercise the changed behavior on the preview (write down what you saw) → backup → merge → read-only drift comparison on test and prod. The pipeline step verifies versions and deploy; the exercise step is the behavior proof. Only a successful isolated preview counts. Skipped, cancelled, or failed preview leaves the change unverified. Falling back to shared test is not proof.

Preview slots: vendor removes a preview when its PR closes. Default TTL is 3h since the branch's last update; repo config can override. An hourly scheduled reaper deletes expired preview branches; a push recreates the branch; the default/persistent branch is never deleted; the reaper logs each deletion (branch, PR, last update, time). When every slot is occupied, report the PRs holding them and let the owner decide.

Mock mode (optional): explicit opt-in with synthetic data and no hosted requests. Never counts as database or preview proof.

Merge to default branch can apply to every environment connected to it. Merge only when every one of those should receive the change. Merge deploys to both test and prod. A preview or branch environment stands in for a test deploy before merge. No separate staging stage.

Medium and high changes, after tests and deterministic checks pass: [recoverable-change](../../../shared/recoverable-change.md). Prefer fix-forward over revert. Database migrations are not easily reversible. Revert only when unavoidable.

## What you leave alone

- Default branch: no direct pushes, no skipped hooks
- Creating hosted preview environments by hand, or connecting an unconnected project
- Pointing a preview at production via query parameter or saved browser state
- Hosted SQL, deploys, data-apply scripts against shared or live data store
- Debug, discovery, or speculative changes in production
- Second writer applying data changes from CI while vendor integration also applies on merge. One writer

Schema and code checks run locally. Hosted non-production and live are not sandboxes: production receives a change that already proved itself in a lower env. Exception: explicit, one-time directive for one named investigative action in production. Ask first; name the risk.

## Rules are not a lock

Prompt rules stop an agent that loads and follows them. They don't stop another tool, a hook bypass, the website, or an agent whose user said ship. A credential can change live data with no push. Back rules with controls, sized to profile in `merge-policy.md`:

- Take write-capable data credentials out of agent envs; leave read-only access to non-production store
- Agents authenticate as bot user, not admin. Under `conservative` and `balanced`, bot is not on default branch push allow-list
- Protect default branch: require PR, dismiss stale approvals, block force-push and deletion, apply rules to admins. Code owners cover data tree and agent-governing files
- Repo can't require these → keep write access with owner alone

A check living in the PR can be deleted by that PR. Run risk check from default branch.

## Loud check

Required check on default branch computes tier (higher of declared tier and path floor) and prints who must approve under active profile. Stays red until they have. Until forge can require a check, this is a design, not a gate.
