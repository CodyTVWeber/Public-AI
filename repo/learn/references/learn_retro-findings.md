# Learn retro findings

One pass. Window 2026-12-15 to 2026-12-16. `shipMode` is `issue-or-draft` because three findings are `complex`.

Local: install the resulting rule in the consuming repo or user setup (`AGENTS.md`, `.ai/rules`).

Public-AI: a complex finding stays a draft for a person to shape. Wording-only findings are [the wording change](https://github.com/CodyTVWeber/Public-AI/pull/130). This file does not restate those lines.

## Pattern: cloud agents discover installed skills because catalog links

| Field | Value |
| --- | --- |
| id | `466c64e4c62d61d342602d781afebb9d0498765693253df059279f6862324bf5` |
| fingerprint | `cloud agents discover installed skills because catalog links` |
| kind | `error` |
| safety | `complex` (`hook-or-error`) |
| scope | all repos that install this pack |

Root cause: catalog links point at a gitignored install tree, and some hosts skip those links. An environment image can also boot without the chain file on disk, so the named chain never starts.

Proposed change: the install-then-read gate ([pull request](https://github.com/CodyTVWeber/Public-AI/pull/126)). Do not add a second gate. Do not commit materialized skill files on a consumer branch.

## Pattern: materializing skill copies rejected chosen direction install read

| Field | Value |
| --- | --- |
| id | `ab5978279d8d94c7e756ca7bef493a4fd5f458e0c80ad68d0281056324c2dfb8` |
| fingerprint | `materializing skill copies rejected chosen direction install read` |
| kind | `disagreement` |
| safety | `complex` (`default-complex`) |
| scope | all repos |

Root cause: copying skill files into the consumer branch was turned down. The gate in the section above is the direction. Starting the copy again, or starting that gate again, duplicates work.

Proposed change, for a person to place: before starting a fix, search existing pull requests for that change. A turned-down approach stays turned down. `safety.mjs` does not treat `disagreement` as wording-only, so this sentence is not in the wording change.

## Pattern: environment image build fails when extra cli binary

| Field | Value |
| --- | --- |
| id | `3e88a6b59724123cbc0063e86d6146414661a66d1c439e4bb232f60e48d2c809` |
| fingerprint | `environment image build fails when extra cli binary` |
| kind | `error` |
| safety | `complex` (`hook-or-error`) |
| scope | the consuming repo's environment image |

Root cause: the image install copies a second binary out of a CLI archive. When the archive has only the primary binary, `install` cannot stat the extra file and the image build stops. Agents keep booting the image already saved, which is why the chain file can be missing.

Proposed change: copy the extra binary only when the archive contains it. The primary binary still installs.

A person does this in the consumer cloud install, then rebuilds the environment image. It worked when the image saves and the CLI version command prints the pinned version. This pack does not own that script. No production change.

## Wording-only fingerprints

These are `safe` (`wording-one-rule`). The lines live in the wording change, not here.

| fingerprint | file |
| --- | --- |
| `always launch cloud agents host fast switch off` | `shared/pick-model.md` |
| `adding rule contradicted another sentence same file check` | `shared/edit-reduce-add.md` |
| `client merge publishes production while server calls still` | `shared/change-pipeline.md` |
| `approval relayed by another agent cannot honored person` | `shared/conversation/external-system-writes.md` |
| `another caller resumed flight agent unrelated work opened` | `shared/delegate-work.md` |
| `handoff person always names how try result what` | `shared/conversation.md` |

Model names stay in [model-ids](../../../shared/model-ids.md). The Fast switch line does not change the tier tree.
