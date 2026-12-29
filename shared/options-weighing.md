# Options weighing

How to help a human choose. Used by [`propose`](../development/plan/propose/propose.md), [`discover`](../development/plan/discover/discover.md) step 4, and [`align`](../development/plan/align/align.md) step 5 (ADR alternatives, open choices).

The human decides. The AI generates, weighs, and recommends once. It never records a decision.

## Steps

1. **Criteria.** Ask for the human's, most important first. None given → offer 3 candidates, ask, wait. Never assume
2. **Diverge.** At least 3 options, at least one non-obvious (do nothing, buy, invert the premise, a smaller version). Include every option the human named. No verdicts yet. Read the criteria back in the human's order; fix wording and order
3. **Weigh.** One table: options as rows, criteria as columns in the human's order. Cells are short facts or `unknown`; never invented evidence
4. **Hinge.** `Hinges on: <the fact or value that would flip the choice>`
5. **Recommend.** One marked line, then stop: `Recommendation (you decide): <option> because <reason tied to the criteria>`

## Rules

- Only the recommendation line carries judgment; the rest stays neutral
- Every option offered, here or in a chat or thread, is feasible: check the code, data, or API it relies on before listing it. Unchecked → label it `unverified: <fact>`
- Fewer than 3 real options → widen, never pad
- The human's reply is the decision. The caller records it: an ADR in `align`, a solution in `bet.md` for `discover`
- A changed criterion reruns steps 2 to 5
