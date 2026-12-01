# outline-output

Nested-outline output shape for all agent output: chat, drafts, PR descriptions. Word economy, plain voice, rejected patterns, handoff rules, and a self-check backed by [email-style](../email-style/)'s lint.

Install: link this folder into your agent's skills dir ([vendor paths](../../../AI-setup/README.md#vendor-paths)).

## Invoke

- `/outline-output`
- "Keep it scannable"

## Lint

```bash
node skills/writing/email-style/scripts/draft-lint.mjs FILE --profile output
```

Checks banned phrases, emoji, time-zone labels, opening length. Exit 0 clean, 1 violations, 2 usage; install `email-style` alongside.
