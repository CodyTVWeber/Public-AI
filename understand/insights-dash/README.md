# insights-dash

A growth dashboard at a path the user names. Steps: [insights-dash.md](insights-dash.md).

Install: link this folder into your agent's skills dir ([vendor paths](../../repo/ai-setup/README.md#vendor-paths)).

```
/insights-dash
```

`growth-rules.md` in the dashboard directory is yours. It is not part of this repo. It names focus areas, data sources, and scoring.

## Templates

The scaffold the skill copies. Detail pages share [shared/detail.css](shared/detail.css) and [shared/copy-code.js](shared/copy-code.js).

| File | Purpose |
|---|---|
| `report.html` | Main dashboard scaffold |
| `detail-commit-cadence.html` | Why commits matter, fix steps, copyable prompts |
| `detail-test-first.html` | TDD habit building, pattern examples, copyable prompts |
| `detail-tooling.html` | Tool adoption framework, scoring approach, getting-started steps |
| [`shared/detail.css`](shared/detail.css) | Layout the three detail pages share |
| [`shared/copy-code.js`](shared/copy-code.js) | Copy button the three detail pages share |

## Example

Open [`templates/report.html`](templates/report.html). Focus cards and list items link to the detail pages, and [`templates/slideshow.html`](templates/slideshow.html) walks the layout.
