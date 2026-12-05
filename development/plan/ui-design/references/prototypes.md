# Prototypes

A prototype answers one open question. Pick the cheapest form that answers it.

| Question | Form | Where |
|---|---|---|
| Is the layout and order right? | Static frame | Figma, or one HTML page |
| Can a person finish the job? | Clickable flow | Figma prototype links, or throwaway code |
| Does the motion or timing feel right? | Code | A throwaway branch or a scratch route |
| Does it work with real data? | Code against the real system | A flagged route |

## Rules

- Name the question before building; the prototype ends when it is answered
- Show the states: empty, loading, error, and done
- Use the picked design system's tokens and components, so the result carries over
- Throwaway code lives off the main branch; record the link, not the code
- Usability test (from `discover`): 3 to 5 people, one task each, watch without help

## Test

Write each as one line in the bet or the spec:

```
Prototype: <link>
Question: <the one question>
Pass when: <observable result, e.g. 4 of 5 finish the task unaided>
Result: <pass|fail>: <what changed>
```
