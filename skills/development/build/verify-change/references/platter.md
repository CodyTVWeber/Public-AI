# Verify platter

The PR sections a reviewer follows to say yes.

| Section | Holds |
| --- | --- |
| Where | A link to each changed place (`path:line` or a forge permalink) and the screen URL or endpoint |
| Diagram | One mermaid of the changed hop. The changed node is the one Where links. Omit when the body says no behavior change |
| Proof | UI: images and/or video. Edge: the script path and its stdout. Otherwise the query, curl, or test output. Columns: Claim, Kind, Checked, Result |
| Try it | 1 to 8 numbered steps. Each step is an action and what the reviewer should see. Include running the script when one exists |

**Checked** is the command, script, or action that ran. **Result** is pass or fail plus the output the reviewer can see.

Docs-only: **Where**, and a Proof row that says no behavior change. No diagram and no invented media or scripts.