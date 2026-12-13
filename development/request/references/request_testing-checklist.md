# Testing checklist

Walk this tree while drafting a request. Copy a leaf only when the source has something to check. Omit every other leaf, and omit a parent that has no copied child. Never write `None`.

Unit leaves are fuzzy at this stage: implementation code does not exist yet. Name domain invariants, boundary values, and pure logic. Do not invent a file path or a function name.

Deployed leaves are concrete: the external contract is known.

UI touch (a screen, page, component, or `assess.sh` `ui`): also record screens and states (empty, loading, error, success) in the request body, and copy all four UI leaves.

## Deployed / External-Facing

- UI
  - Flows
    - The path a person takes through the named screens, including empty, loading, error, and success
  - Visual / UI-grader
    - Layout, type, and color against the named design source
  - Accessibility
    - Keyboard, contrast, and names on those screens
  - Responsive & dark mode
    - Narrow and wide, both color schemes
- API
  - Contract
    - The caller-visible request and response the acceptance criteria name
  - Auth
    - Allowed and denied callers, when the source names auth
  - Error states
    - Rejected and failed calls return the documented error
- Data / Persistence
  - DB migrations
    - The schema change applies and reverses on a throwaway database
  - Outcome tests
    - The stored result matches the acceptance criteria

## Unit Testing

- Domain invariants and boundaries
  - The rule and the boundary values. No file path. No function name

## Manual & Other

- Exploratory UX
  - Walk the screens off the written flows
- Security & privacy
  - Auth, secrets, and private data stay unexposed
- Performance & load
  - The named budget under the expected load
- Cross-browser or device
  - The named browsers or devices
- Rollback & ops
  - The change reverses without a second product change
