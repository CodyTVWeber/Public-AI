---
name: propose
description: Weigh options for a choice the human owns. Diverge to at least 3 options, agree the human's criteria, weigh in a table, name what the choice hinges on, then give one marked recommendation and stop. The AI never decides or records a decision. Use for "propose", /propose, "which option", "weigh these", or an open choice in align or discover.
argument-hint: "[the choice, options already on the table, or a path]"
min-tier: standard
---

# Propose

Help a human pick. The AI never decides. Procedure: [options-weighing](../../../shared/options-weighing.md). Upstream of an [`align`](../align/align.md) ADR and of [`discover`](../discover/discover.md) step 4.

## Steps

1. **Restate the choice.** One line: the decision, who owns it, what it affects. Ask for the criteria that matter, most important first, and any option already on the table. **End the turn.** No criteria yet → offer 3 candidates with a one-line reason each; never assume them
2. **Diverge.** At least 3 options: the ones the human named, plus at least one non-obvious (do nothing, buy, invert the premise, a smaller version). No ranking, no verdicts yet
3. **Agree the criteria.** Read the criteria back in the human's order. Fix wording and order. **End the turn** until confirmed
4. **Weigh.** One table: rows are options, columns are the criteria in the human's order. Cells are short facts or `unknown`; never invented evidence
5. **Hinges on.** One line: `Hinges on: <the fact or value that would flip the choice>`
6. **Recommend.** Exactly one line: `Recommendation (you decide): <option> because <reason tied to the criteria>`. Then stop

## Rules

- The recommendation line is the only judgment. Everything above it is neutral
- Never write an ADR, edit `alignment.md`, or mark anything decided. The human's reply is the decision; the calling skill records it
- Fewer than 3 real options → say so and widen, never pad
- A criterion the human changes later reruns steps 3 to 6

## Related

- [options-weighing](../../../shared/options-weighing.md): shared procedure for `propose`, `discover`, and `align`
- [`align`](../align/align.md): records the human's pick in an ADR
