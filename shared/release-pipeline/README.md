# Release pipeline

Config-driven path from a change to production. Consumers supply `release-pipeline.json`. Pipeline code stays generic.

## Placement

| Piece | Path |
| --- | --- |
| CLI and modules | `shared/release-pipeline/` |
| Schema and example | `schema/`, `examples/` |
| Current doc | this file |

`shared/` is in the public-ai-sync core path list, so consumers receive this folder.

## Config

Default path: `release-pipeline.json` at the repo root. A committed `release-pipeline.path` file may name another relative path. Environment variables do not change the path.

`release-pipeline.sh config-check` validates the file, rejects unknown keys, and prints defaults applied.

Safe defaults: gate closed, bypass off, auto-deploy off, reports required when a report command is named.

Config holds variable names, never secret values.

### Consumer keys

| Key | Role | Default |
| --- | --- | --- |
| `approver_names` | When non-empty, `approved_by` must be in this list | `[]` |
| `approval_form` | Path of the written approval form | empty |
| `per_deploy` | Each production deploy needs a covering approval | `true` |
| `bypass` | `"off"` or `{flag_file, flag_key, value:"off"}`. `"on"` fails. The live flag is the committed flag file | `"off"` |
| `deliver_to` | Packet delivery folder | `packet.output_dir` |
| `contents` | Packet sections to seal | full section list |

These keys are the schema names. Nested `gate.approver_roles` remains the role list.

## CLI

```sh
bash shared/release-pipeline/release-pipeline.sh config-check
```

After sync, consumers run `bash .public-ai/shared/release-pipeline/release-pipeline.sh <command>`.
