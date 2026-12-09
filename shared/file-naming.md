# Script naming

Name = `<skill>-<specifics>.<ext>`. First word: the skill that owns and runs the script. Then kebab-case words, most general to most specific.

| Name | Reads as |
|---|---|
| `verify-capture-before-after.sh` | `verify` stage → capture → before and after |
| `watch-loop.sh` | `watch` stage → loop |
| `review-stages.sh` | `review` stage → stages |

## Prefix

- Use the repo's own word for the skill: its directory name (`watch`, `review`), or the shorthand the repo already speaks (`verify` for `verify-change`). Never a synonym
- Sub-skill script: the sub-skill name (`review-security-...`)
- Shared by several skills: name it for the domain or concept that owns it, the one place it is documented, never a caller. Decide: where does its doc live? Take that folder's term. Two owners claim it → lift it ([business-capability-structure](business-capability-structure.md)), then name it for the lifted folder

## Never

| Bad | Why |
|---|---|
| `helper.sh`, `run.sh`, `utils.sh` | Generic; names no skill or job |
| `capture-before-after.sh` | No skill word |
| `scripts.sh`, `verify.sh` | Restates the directory; adds no specifics |

## Scope

- Applies to new scripts: Bash, Node, any allowed language ([scripting-languages](scripting-languages.md)). Test files keep the script name plus `.test`
- Existing scripts: rename only when their skill next changes for another reason, in a separate commit, updating every reference. No mass rename
- Enforced by: review
