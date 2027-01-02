---
paths:
  - "**/*.{js,jsx,ts,tsx,mjs,cjs,py,java,kt,kts,go,rs,rb,php,cs,swift,sh,sql}"
---
# Ban comments

Code ships with no comments. Self-documenting code only. A name, a type, or an extracted function says it instead. If code needs a comment to explain what it does, rewrite it. What a comment would have said goes in a name, in `AGENTS.md`, or in a repo doc, never in the code. Err toward another name, constant, function, or test. Code that reads beats a comment and beats a doc.

**Scope:** every language, every line added or touched, tests included, in hand-written and AI-written code. Out: untouched lines and files a tool generates (OpenAPI/Orval output, codegen dirs); their comments come from the source, so fix the source. The checker skips generated paths and files whose first lines say `@generated`, `DO NOT EDIT`, `Code generated`, or `auto-generated`.

## Instead of a comment

| Would write | Do this |
| --- | --- |
| What the next block does | Extract named function. The call is the sentence |
| What a value means | Name the constant |
| What a name means | Rename it |
| Section banner | Order file: public API first, helpers below |
| Why an empty catch is fine | Call named helper, e.g. `ignoreOptionalFailure(err)` |
| What changed in this diff | Write code as it works now. History → commit message |
| Why a design, quirk, tradeoff | A name, a test, or the commit message. A doc only when the fact cannot live in code, linking [docs-current-or-dated.md](docs-current-or-dated.md) |
| `TODO` / `FIXME` | The tracker |
| What a function returns or accepts | The type and the name |
| Usage example | A test |
| Anything a reader or an agent must know that a name cannot say | `AGENTS.md` or a repo doc ([docs-current-or-dated.md](docs-current-or-dated.md)), linked from where it matters. Never a comment |

## Allowed: machine-read lines, not prose

| Shape | Example |
| --- | --- |
| Shebang | `#!/usr/bin/env bash` |
| License header | `// SPDX-License-Identifier: MIT`, `Copyright …` |
| Tool directive with reason after `--` | `// eslint-disable-next-line no-empty -- empty probe is the signal` |
| Compiler or type directive | `// @ts-expect-error -- upstream type is wrong`, `# type: ignore[x] -- …`, `//go:build` |

Bare directive with no reason = comment, blocked.

## Repo override

Repo publishing a library whose reference docs are generated from doc comments states that in its `AGENTS.md`. Then only generated-doc comments on the public API are allowed.

## Enforcement

- Write with no comments. `code-quality-check.sh` blocks an added comment after every edit and at agent stop (agent hooks), and at pre-commit. `check-clean-code.sh` and `lint-clean-code.sh BASE` block them too. The edit fails until the comment is gone
- `CLEAN_CODE_SKIP=1` denied by git guard. Fix the code instead
