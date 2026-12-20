# Layered judgment

Id: `layered-judgment` · Version: `v1`

When a job needs judgment over many items, filter in layers from deterministic to indeterministic, cheapest first. Keep only layers a sample proves helpful. Codify the kept sequence so it is reusable.

## Layers

1. Deterministic checks — exact, cheap, repeatable (type, orientation, duplicates, folders, size, measured quality such as blur or darkness)
2. Decision model — input plus a fixed list of choices; returns a choice with a probability. Sits between deterministic and indeterministic; typically cheap. Middle filter, never the final chooser
3. Cheaper vision or generative model — on what remains
4. Most expensive model, or careful human/assistant review — only on what is still left

## Keep or drop

Before adding a layer to the lasting process, run it on a sample. Keep it only when it improves outcomes. A layer that is not helpful is not kept because it sits in the sequence.

Once useful layers are known, write the whole process as a reusable script, skill, or rule.

## Sample evidence

On a photo-selection sample, small local decision models remove some bad picks; none is reliable as the final choice. Use the decision model as a middle filter; later review covers what remains.

## Related

- Scripts before AI judgment: [muscles-and-skeleton](muscles-and-skeleton.md), [deterministic-checks](deterministic-checks.md)
- One model for one spawn: [pick-model](pick-model.md)
- Verification amount by stakes: [data-sufficiency](data-sufficiency.md)

## Source

Owner · 2026-12-20

## Enforcement

- Agent judgment on every multi-item judgment job
- `setup-repo` copies this file into the target `.ai/rules/`
