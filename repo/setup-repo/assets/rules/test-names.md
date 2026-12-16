---
paths:
  - "**/*.{js,jsx,ts,tsx,mjs,cjs,py,java,kt,kts,go,rs,rb,php,cs,swift,sh,sql}"
---
# Test names

Group tests by the thing under test; name cases inside the group.

- One group per unit of behavior: a function, endpoint, use case, or screen job. Name it for that thing
- Case names state only the case: input or condition → outcome. Drop words the group already says
- Never repeat the group name in a case name. No "should", no "test" filler
- One behavior per case
- Nest a sub-group only when cases share a setup or condition

Nested-block runner (Jest, RSpec, Kotest, Go subtests):

```js
describe("findPokemon", () => {
  it("returns the match by name", () => {})
  it("is case-insensitive", () => {})
  it("returns null when none match", () => {})
})
```

Flat-name runner (Bash, JUnit, pytest): group is the prefix, case follows `_`.

```bash
findPokemon_returnsMatchByName
findPokemon_isCaseInsensitive
findPokemon_returnsNullWhenNoneMatch
```

Review: ungrouped tests or case names repeating the group are a suggestion.
