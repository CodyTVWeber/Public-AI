# Dark endpoint

An endpoint is dark when a normal client cannot call it. Only a direct API call reaches it. Exercise it that way until it works. Then move it to the user-facing place.

## Isolate

- No client, screen, job, or generated client method calls it
- Auth still applies. Hidden is not anonymous
- A direct request with the right credentials gets a real response
- Normal clients keep the calls they already have

## Prove

- Call it directly. Check status, body, and the failure path
- Fix it while it stays dark

## Move

- Point the user-facing caller at it, or fold the behavior into the endpoint that caller already uses
- Remove the dark route in that same change when nothing else calls it ([delete-replaced](delete-replaced.md))

## Not this

- A public route with no tests
- An experimental folder. This is a shipping path

## Open questions

These stay open. This file does not decide them.

- Whether functions or endpoints ship dark, with security around them, before a normal client can call them
- Whether every endpoint gets a developer set of pages to exercise it
- Whether that developer set conflicts with database branching
