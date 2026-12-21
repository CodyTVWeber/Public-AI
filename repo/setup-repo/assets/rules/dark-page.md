# Dark page

Build a UI feature on a hidden page or a developer menu. People on the normal path do not see it. Exercise it there until it works. Then move it to the user-facing place.

Preferred rollout for a UI feature when the product can host a hidden page or a developer menu.

## Isolate

- The route, screen, or menu entry is absent from normal navigation
- Reach it by a direct URL or a developer menu a normal session does not show
- Writes stay off the normal user path, or stay behind that same hidden entry
- A normal session still renders the screens it rendered without this feature

## Prove

- Run the feature on that page through empty, loaded, error, and success
- Fix it there. Leave normal navigation pointed away from it while it fails

## Move

- Move the working feature into the user-facing location
- Remove the hidden entry in that same change when nothing else uses it ([delete-replaced](delete-replaced.md))
- A flag still fits a cutover that is not a UI surface ([small-mrs](small-mrs.md))

## Not this

- A long-lived branch in place of a hidden page
- An experimental folder. This is a shipping path
