# AI files by domain

Date: 2026-12-04
**Branch:** `cursor/ai-files-by-domain-7645`
**Status:** done

## Context

Skill folders already follow [business-capability-structure](../../../../shared/business-capability-structure.md): spoken domains, narrower folders inside them ([skills-tree](../../../../shared/skills-tree.md)). The rest of the AI files do not. `rules/` is a flat list. `scripts/guard` and `scripts/lint` are grouped by mechanism. `skills/` is itself a technical root above the domains.

The 2026-11-27 plan lists that folder move under Out of scope. This plan is that move for every kind named in the glossary.

Align skipped: `assess.sh` size small, vagueness low.

Read from: `origin/main` `454732231e4814cbc7ccac475edf7512ea5637c7`. Merge of that ref into this branch: already the base. Nothing further to merge.

## Terms

[AI files](../../../glossary.md#ai-files): instruction and enforcement for how the agent behaves. Kinds: rules, skills, entry files, prompts, templates, catalogs, hooks, linting, privacy and size gates. This move covers each kind. Tests of a check move with the check ([test-names](../../../../shared/test-names.md)); the glossary leaves those tests outside the term. Plan docs stay in `docs/plans/`.

`docs/`, `site/`, `packages/` (except path updates in `public-ai-sync`), and `test-consumer/` stay at the pack root. Links inside them update when a target moves.

## Why this approach

The parent rule already forbids a technical layer as the tree. `skills/`, `rules/`, and `scripts/` are that layer for this pack. Applying the same rule needs no second scheme.

Role folders (`rules/`, `scripts/`) are legal under a domain. [frustration-fix-agent](../../../../shared/frustration-fix-agent.md) puts the domain first and the role second. They are not legal as the top of the pack.

Install hosts and the sync package already bind the names `rules`, `skills`, and `scripts`. Those names stay a projection at install time. They are not a second authored tree in git.

## Decisions

### D1. Authoring root

| Path on `origin/main` | Authoring path |
| --- | --- |
| `skills/development` | `development` |
| `skills/engineering` | `engineering` |
| `skills/experimental` | `experimental` |
| `skills/life` | `life` |
| `skills/repo` | `repo` |
| `skills/understand` | `understand` |
| `skills/writing` | `writing` |
| `skills/start-here` | `start-here` |

`start-here` stays a router beside the domains, not inside one. Domain list stays the one in `skills-tree` (rewritten in place as the pack tree). Do not add a domain a person does not already say (`conduct`, `platform`, `core`).

### D2. Placement

Count distinct load sites. A load site is a skill or a check that runs because of the file. Do not count an index (`AGENTS.md`, `rules/README.md`, `skills/CATALOG.md`) or a byte copy (`skills/repo/setup-repo/assets/`).

| Consumers | Home |
| --- | --- |
| 1 domain | That domain, beside the skill or check that loads it |
| 2 | Guideline: nearest `shared/` (inside the domain, or the pack root when the two domains differ) |
| 3 or more | Pack-root `shared/` |

`shared/` uses names that already exist (`conversation/` is one). A single file does not get a folder. A crowded `shared/` groups deeper by a name the files already use (`clean-code`, `conversation`). The count wins over any example in this plan. A multi-domain file does not move into one domain.

Examples to re-count at move time, not homes to force:

| File | Load sites seen from `4547322` | Likely home |
| --- | --- | --- |
| `rules/delegate-work.md` | `development` (`write-plan`, `implement`) and `repo` (`learn`) | pack `shared/` |
| `rules/docs-current-or-dated.md` | `development` (`align`, `review-code-quality`, `monitor`) and `experimental` (`context-reuse`) | pack `shared/` |
| `rules/research-latest-main.md` | check `scripts/guard/research-ref.sh`; `experimental` only mentions it | `repo`, beside the check, if the mention is not a load |

### D3. Readers

`sourceDir` in `skills/repo/setup-repo/scripts/lib/setuplib/skills_sets.mjs` returns a pack only when `skills/` is a directory. Recognition becomes: `repo/setup-repo` or `skills/repo/setup-repo` exists. A directory named `development` is not the marker (a host repo can have one).

`findSkills` walks `skills/` while that directory exists, and walks each domain directory at the pack root when present. It does not walk `docs`, `site`, `packages`, `test-consumer`, or `AI-setup`. The skip set in that file (`experimental`, `scripts`, `assets`, `references`, `node_modules`) stays, so `experimental` stays off `--skills all`.

`scripts/lint/check-links.sh` scans `skills/` and `rules/` only. It also scans each domain directory and `shared/` when present.

`scripts/lint/check-skill-catalog.sh` reads `skills/CATALOG.md` and `skills/repo/setup-repo/assets/skills-manifest.json`. Catalog moves to pack-root `CATALOG.md` in the same commit as the checker. The manifest moves with `setup-repo`.

### D4. Projection, not a mirror in git

`packages/public-ai-sync/lib/vendors.mjs` copies top-level `rules`, `skills`, `AI-setup`, and `AGENTS.md`. `link-skills` (`skills_sets.mjs`) links each skill by directory name into `.ai/skills/<name>`. `setup-repo` copies `assets/rules` into `.ai/rules`.

Those consumer paths stay. The sync writer builds `.public-ai/skills` and `.public-ai/rules` from the domain tree at install time. Git does not contain a second `skills/` or `rules/` tree. `copies.list` pairs each authored rule to `repo/setup-repo/assets/rules/` (the flat install image). `check-copies.sh --fix` copies authoring → image.

`packages/public-ai-sync/lib/tools.mjs` points `code-quality` at `skills/repo/setup-repo/assets/scripts/code-quality-check.sh`. That path follows `setup-repo` to `repo/setup-repo/...`.

### D5. Every kind

Prompts and templates have no pack-root directory of their own. They sit inside the skill that owns them (`presentation/template.html`, plan and align templates, `assets/pr-body.md`) and move with that skill.

| Kind | Authoring home | Stays at the pack root |
| --- | --- | --- |
| Rules | D2 | — |
| Skills | The domain directories in D1 | — |
| Prompts, templates | Inside the owning skill | — |
| Catalogs | `CATALOG.md` at the pack root. `skills-manifest.json` moves with `setup-repo` | `CATALOG.md` |
| Hooks | Adapter beside the check it calls | `.claude/settings.json` (the host reads that path). Command strings follow the checks |
| Linting | Beside the rule it enforces. Guardrail CI templates under `setup-repo/assets/ci` move with `repo` | — |
| Entry files | `AI-setup/` moves to `repo/ai-setup` | `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` ([agent-source](../../../../shared/agent-source.md): hosts read those names) |
| Privacy | `PRIVACY.md`, `scripts/check-privacy.sh`, `scripts/lib-privacy.sh` move to `repo/` | Sync still emits a consumer-root `PRIVACY.md` from that file |
| Size gates | — | `.mr-size`, `.func-size`. The checks read that path in every repo, including this pack |

`.github/workflows/pages.yml` publishes the site. `.github/workflows/public-ai-sync-bump.yml` publishes the package. Guardrail CI is the `assets/ci` set, and that set moves with `repo`.

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| pack-tree | `skills-tree` describes the pack root, not a `skills/` prefix. No moves | docs band | none | `rules/skills-tree.md`, its assets copy, `rules/README.md` |
| readers | Finders, link check, catalog check, and sync accept a domain root and a `skills/` root | support band | pack-tree | `skills/repo/setup-repo/scripts/lib/setuplib/skills_sets.mjs`, `scripts/lint/check-links.sh`, `scripts/lint/check-skill-catalog.sh`, `packages/public-ai-sync/lib/vendors.mjs`, their tests |
| move-small-domains | Mechanical move of the smaller domains and `start-here`; relative links resolve | support band | readers | `life`, `writing`, `understand`, `engineering`, `experimental`, `start-here` |
| move-development | Mechanical move of `development` | support band | move-small-domains | `development` |
| move-repo | Mechanical move of `repo`, including the install image and the sync tool path | support band | move-development | `repo`, `packages/public-ai-sync/lib/tools.mjs` |
| place-shared | Rules, checks, privacy, and `AI-setup` move by D2 and D5; hooks and the script table point at those paths | support band | move-repo | `rules`, `scripts`, `shared`, `AI-setup`, `PRIVACY.md`, `AGENTS.md`, `.claude/settings.json`, `scripts/lint/copies.list`, `scripts/install-hooks.sh` |
| drop-fallback | Readers stop treating a `skills/` directory as required. Empty technical roots are gone | support band | place-shared | the readers from slice `readers` |

Low-risk repo: a support diff over the hard line is advisory. Split a slice on a seam from this table if a review cannot read it in one pass. Safest first: the dual-read lands before any move; the fallback drop is last.

## Concrete steps

### pack-tree

1. Rewrite `rules/skills-tree.md` in place. Keep the domain and node table. State that those domains are pack-root directories. State D2 in one sentence and point at the parent rule for the count. Point `development → rules/` at pack `shared/` and at the domain that owns a single-consumer rule. Keep: skill name = directory name = frontmatter `name`; group `README.md`; `start-here` at the top; moves are their own commit; `check-links.sh` passes after a move.
2. `rules/business-capability-structure.md` stays the parent. Its last line still points at `skills-tree`. Do not restate the parent inside `skills-tree`.
3. `scripts/lint/check-copies.sh --fix` so `skills/repo/setup-repo/assets/rules/skills-tree.md` matches.
4. One row edit in `rules/README.md` for the tree line.

### readers

5. `sourceDir` and `findSkills` per D3. A fixture pack with `skills/life/weekend-list/SKILL.md` still resolves `weekend-list`. A fixture pack with `life/weekend-list/SKILL.md` and `repo/setup-repo/` resolves the same name. A fixture with `test-consumer/ai-source/skills/demo/SKILL.md` does not return `demo`.
6. `check-links.sh` scans the same roots. Existing `skills/` and `rules/` trees still pass.
7. `check-skill-catalog.sh` reads `skills/CATALOG.md` when present, else pack-root `CATALOG.md`.
8. Sync: a fixture whose body is domain folders still produces consumer paths `rules` and `skills` (projection). A fixture whose body is still `rules/` and `skills/` still produces those paths. Tests live next to `scripts/tests/public-ai-sync.test.mjs` and `packages/public-ai-sync`.

### move-small-domains, move-development, move-repo

9. `git mv` each domain. In the same commit, rewrite relative markdown links so `check-links.sh` exits 0. Rewrite root `README.md` links (`skills/start-here`, `skills/CATALOG.md`, `skills/repo/setup-repo`, `rules/`).
10. On `move-small-domains`, move `skills/CATALOG.md` to `CATALOG.md` and fold `skills/README.md` into the root `README.md` group list. Delete `skills/README.md`.
11. On `move-repo`, update `packages/public-ai-sync/lib/tools.mjs` and the hook paths in `packages/public-ai-sync/README.md` that cite `skills/repo/setup-repo/assets/scripts/`.
12. Do not edit files under `repo/setup-repo/assets/` by hand except path strings inside them. Rule bytes stay a `check-copies` pair.

### place-shared

13. For each file in `rules/` (except the assets copy) and each top-level check under `scripts/`, record the load-site count in the commit message and move per D2. Tests move with the check they exercise (`rules/test-names.md`).
14. Retarget `scripts/lint/copies.list`. Run `check-copies.sh --fix`.
15. `scripts/install-hooks.sh`, `.claude/settings.json` command paths, and the script table in `AGENTS.md` and `repo/ai-setup/AGENTS.md` use the paths that exist after the move. Adapters move with the check they call. `git mv AI-setup repo/ai-setup`. `git mv PRIVACY.md`, `scripts/check-privacy.sh`, and `scripts/lib-privacy.sh` into `repo/`. `.mr-size` and `.func-size` stay at the pack root.
16. `scripts/tests/run-all.sh` moves with the checks it runs, or stays a one-file runner at the pack root if it has every domain as a consumer. The count decides.

### drop-fallback

17. Delete the `skills/`-directory requirement and the reader branch that exists only for that directory. `scripts/tests/` that built a `skills/` fixture keep that fixture as the consumer projection case, and add the domain-root case beside it.
18. `git grep` for `skills/repo/setup-repo` and for `](rules/` under the pack. A remaining authoring path is a miss. A remaining consumer-projection string inside `public-ai-sync` is expected.

## Risks

- A relative-link rewrite misses a target outside `check-links` (`AGENTS.md`, `docs/`, `packages/`). Step 18 is the backstop.
- Counting `AGENTS.md` as a load site would pin every rule in `shared/` and hide the grouping. D2 excludes indexes.
- `findSkills` skips any directory named `experimental`. Keep that skip when the domain sits at the pack root.
- Sync tests fail if a move commit lands before the projection. `readers` is the lower slice for that reason.
- `copies.list` glob `rules/*.md` matches nothing after the scatter. The pair list updates in `place-shared`, same commit as the moves.

## Monitoring plan

No deployed service. Monitoring skipped.

## Verification

- AC-1: `findSkills` on this pack returns `review` under `development/review/review`
- AC-2: `findSkills` does not return `demo` from `test-consumer`
- AC-3: `scripts/lint/check-links.sh` exits 0
- AC-4: `scripts/lint/check-copies.sh` exits 0
- AC-5: `scripts/lint/check-skill-catalog.sh` exits 0
- AC-6: the pre-commit body `scripts/install-hooks.sh` writes names paths that exist in the pack

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| system | happy | AC-1 | `findSkills` on this pack returns `review` at `development/review/review` | script |
| system | critical | AC-2 | `findSkills` does not return the `demo` skill under `test-consumer` | script |
| api | happy | AC-3 | `scripts/lint/check-links.sh` exits 0 | script |
| api | happy | AC-4 | `scripts/lint/check-copies.sh` exits 0 | script |
| api | critical | AC-5 | `scripts/lint/check-skill-catalog.sh` exits 0 | script |
| system | critical | AC-6 | `scripts/install-hooks.sh` pre-commit body points at files that exist | script |

## Out of scope

- Regrouping `docs/`, `site/`, or the internals of `packages/` and `test-consumer`
- Moving `.github/workflows/pages.yml` or `.github/workflows/public-ai-sync-bump.yml`
- Renaming a skill, or changing `.ai/rules` and `.ai/skills/<name>` on a consumer
- Removing the install-time `rules` / `skills` / `scripts` / `PRIVACY.md` projection
- A structure linter, or a script that sinks files
- Editing the 2026-11-27 plan file
