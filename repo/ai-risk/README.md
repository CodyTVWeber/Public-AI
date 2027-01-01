# AI risk

Generic rules for shipping agent work: how risky a change is, who may merge it under the
organization's chosen policy, and when an agent must stop. The organization picks how much human
approval it wants: `conservative`, `balanced` or `yolo`.

## Use as a skill

Symlink or copy this directory to the agent's skills folder. The agent reads it before shipping,
merging, applying changes to a live data store, or continuing past the slice it was asked for.

## The rules

| File | Decides |
| --- | --- |
| `rules/risk-tiers.md` | Protected paths stay high. Other files take the diff shape. Additive SQL can be Low. Graceful approach: `shared/graceful-change.md` |
| `rules/merge-policy.md` | **The organization's choice.** Who may merge each tier under `conservative`, `balanced` and `yolo`, and how a repo declares its profile |
| `rules/agent-stops.md` | Who may ask an agent to continue. One slice, then stop |
| `rules/shipping.md` | Branch, pull request, local proof, controls that back the rules, and what an agent does not do to a live system |
| [recoverable-change](../../shared/recoverable-change.md) | Medium and high sequence after tests pass: local bubble, evidence, backup, monitor |
| [bias-to-action](../../shared/bias-to-action.md) | Low-risk or `yolo` repo: act, commit, merge, and push without a confirmation round; ask only on a real blocker |

Merge profiles and who may approve each tier: `rules/merge-policy.md`.

To adopt: copy `rules/` to `docs/rules/`, copy `assets/ai-merge-policy.md` to
`docs/rules/ai-merge-policy.md`, and set the `Merge policy:` line.

Two scripts do the lookups: `scripts/merge-policy.sh` (the declared profile, conservative when
unclear) and `scripts/classify-tier.sh` (tier per file from protected path or diff shape, highest wins, who approves).
`scripts/check-restrictions.mjs` validates append-only `.ai/risk/restrictions/*.yml` files.
`scripts/propose-restriction.mjs` proposes one new restriction file from a failure fingerprint.

A pull request takes the highest tier it touches. Prompt rules guide a careful agent. They do not
block a merge until the forge can require a check; `rules/shipping.md` says what to put in place so
the rule and the button agree.

Stack order (safest change first) is the small-MR rule in `repo/setup-repo`. This skill
does not replace that. It says who is allowed to merge each tier. The pull request body that makes
the review easy is the `verify-change` skill.
