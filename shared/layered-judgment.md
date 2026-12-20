# Layered judgment

Id: `layered-judgment` · Version: `v1`

General pattern for any process that handles large amounts of things — linting, clean-code review, media selection, and similar. Filter in layers from deterministic to indeterministic, cheapest first. Keep only layers a sample proves helpful. Codify the kept sequence so it is reusable.

## Layers

1. Deterministic checks — as many reasonable exact, cheap, repeatable checks as fit (file type, size, orientation, duplicates, folders, measured quality; lint and static analyzers)
2. Decision model — if one fits: input plus a fixed list of choices; returns a choice with a probability. Sits between deterministic and indeterministic; typically cheap. Judges pass/fail or doubtful (e.g. whether clean code is followed). Middle filter, never the final chooser; flagged or doubtful items feed the next layer
3. Cheaper vision or generative model — on what the decision model flagged or left doubtful
4. Most expensive model, or careful human/assistant review — only on what is still left

## Keep or drop

Before adding a layer to the lasting process, run it on a sample. Keep it only when it improves outcomes. A layer that is not helpful is not kept because it sits in the sequence.

Once useful layers are known, write the whole process as a reusable script, skill, or rule.

## Example evidence

Photo-selection sample (one domain only): small local decision models remove some bad picks; none is reliable as the final choice. That supports the decision model as a middle filter, with later review of what remains.

## Related

- Scripts before AI judgment: [muscles-and-skeleton](muscles-and-skeleton.md), [deterministic-checks](deterministic-checks.md)
- One model for one spawn: [pick-model](pick-model.md)
- Verification amount by stakes: [data-sufficiency](data-sufficiency.md)

## Source

Owner · 2026-12-20

## Enforcement

- Agent judgment on every process that judges many items
- `setup-repo` copies this file into the target `.ai/rules/`
