# Page data schema

Copy `data.example.js` to `data.js` and replace the fictional values.

- Every URL traces to a source; unverified claims start `Not verified:`
- Card: `id`, `title`, `sender`, `received` (YYYY-MM-DD), `due?`, `estimate`, `webLink`, `status {key, label}`, `tags?`, `verdict`, `evidence[]`, `what`, `done`, `left`, `callout?`, `notes?[]`, `groups`, `sections?`
- `status.key`: `overdue`, `reply`, `checklist`, `fyi`, or `stale`
- Group: `{title?, steps[]}`; step: `{id, text, optional?, unflag?, note?, links?}`; link: `{label, url}` or `{label, ref: "webLink"}`
- Section: `{id, title, open?, blocks[]}`; block: `{heading?, items[], table?}`; item: string, `{text, links?}`, or `{copy}`
- Lanes: Overdue, Reply or decide, Checklists, Quick unflags
