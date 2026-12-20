# Layered judgment

Id: `layered-judgment` · Version: `v3`

Any checking, processing, or similar work can and should try this flow. Filter in layers from deterministic to indeterministic, cheapest first. Framing: skeleton (deterministic) → connectors (decision models) → muscles (indeterministic models) — [muscles-and-skeleton](muscles-and-skeleton.md). Keep only layers a sample proves helpful. Codify the kept sequence so it is reusable.

## Layers

1. Deterministic checks (skeleton) — as many reasonable exact, cheap, repeatable checks as fit
2. Decision model (connector) — if one fits: input plus a fixed list of choices; returns a choice with a probability. Connects skeleton to muscles; typically cheap. Judges pass/fail or doubtful. Middle filter, never the final chooser; flagged or doubtful items feed the next layer
3. Cheaper generative or vision model (muscles) — on what the decision model flagged or left doubtful
4. Most expensive model, or careful human/assistant review (muscles) — only on what is still left

## Keep or drop

Every layer, always, gets at least some experiment on a sample before it is relied on — including deterministic checks and cheaper or weaker models. Weaker models, and any layer, can make false calls. The experiment checks that the layer does what it is supposed to do, including false positives, false negatives, and other false calls. Keep a layer only when it improves outcomes. Drop a layer that is not helpful; it is not kept because it sits in the sequence. Experiment whether each layer helps, then codify.

Once useful layers are known, write the whole process as a reusable script, skill, or rule.

## Example evidence

Photo-selection sample (one example only): small local decision models remove some bad picks; none is reliable as the final choice. That supports the decision model as a middle connector, with later review of what remains.

## Related

- Skeleton, connectors, muscles: [muscles-and-skeleton](muscles-and-skeleton.md), [deterministic-checks](deterministic-checks.md)
- One model for one spawn: [pick-model](pick-model.md)
- Verification amount by stakes: [data-sufficiency](data-sufficiency.md)

## Source

Owner · 2026-12-20

## Enforcement

- Agent judgment on every checking, processing, or similar process
- `setup-repo` copies this file into the target `.ai/rules/`
