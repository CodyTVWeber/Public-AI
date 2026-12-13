# write-plan

AI-agnostic skill: write a dated plan markdown file, commit, push, and **ensure a PR exists** (create only if none already for that branch).

Used standalone or as **Phase A** of [plan-implement-review](../../chains/plan-implement-review/).

**Always starts from fresh latest `origin/main`** — never writes a plan on top of a feature branch. See §0 in `write-plan.md`.

Branch and PR steps call `development/chains/plan-implement-review/scripts/{fresh-branch,pr-find}.sh` (repo-root-relative). Outside this repo, install that `scripts/` dir too.

If the work came from a **tracker task** (e.g. Asana), post one Plan comment — rules in [tracker-comments.md](../../chains/plan-implement-review/references/tracker-comments.md).

Large or vague tasks run [`align`](../align/) first (human agrees the work; turn ends after the question). UI tasks carry a **Design** section from the spec or from [`ui-design`](../ui-design/) `quick` (fidelity per [figma-fidelity](../../shared/ui/references/figma-fidelity.md)). An existing `docs/align/<topic>/spec.md` is the plan's scope source; its `alignment.md` `Request:` line (see [`request`](../../request/)) names the request for branch and commit subjects. **Verification** starts from that request's `## Testing Strategy`.

A change that deploys also gets a Monitoring plan ([template](../../ship/monitor/assets/templates/monitoring-plan.md), checked by `development/ship/monitor/scripts/check-plan.sh`); [`monitor`](../../ship/monitor/) runs it after the PROD deploy.

Runtime work carries a **Verification** pyramid (system + api observables, not unit tests), checked by `development/build/verify-change/scripts/check-pyramid.sh`. ATDD and script implementers code against those rows; [`verify-change`](../../build/verify-change/) runs them.

An incoming criteria list (contract, RFP, client asks, acceptance criteria) carries a **Sources** table and a **Criteria** table, checked by `scripts/write-plan_check-criteria.sh` ([criteria-list](../../../shared/criteria-list.md)). Numbered list: sidecar ([strict-requirements](../../../shared/strict-requirements.md)).

Install: link this folder into your agent's skills dir ([vendor paths](../../../repo/ai-setup/README.md#vendor-paths)).

## Invoke

- `/write-plan`
- “Write a plan for …”
- Automatically as plan-builder inside `/plan-implement-review`
