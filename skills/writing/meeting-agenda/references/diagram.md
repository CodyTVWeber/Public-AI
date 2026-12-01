# Diagram

Inline `<svg class="dg">` in section 2. Shows what is known, so the room can correct it. Edit the template's sample; keep its classes.

| Element | Markup | Meaning |
|---|---|---|
| Lane tag | `text.tag` | `A  NAME` above each lane. One lane per path or concern |
| Boundary box | `rect.zone` + `text.bt` | The system or team under discussion. Outside = external |
| Verified box | `rect.box` | Seen in code, config, or docs |
| External box | `rect.box.ext` | Outside the boundary |
| Unverified box | `rect.box` + `rect.box.nvb` + `text.nvt` | Hatched; text `Not verified: <why>` |
| Verified edge | `path.ar` | Solid arrow |
| Unverified edge | `path.ar.dash` | Dashed arrow |
| Pin | `<a href="#qN"><circle class="pc"/><text class="pt">QN</text></a>` | Open question; links to card `qN`. Place on the box or edge it concerns |
| Legend | `rect.lg` group | Solid = verified, dashed = not verified, pin = open question |

- Text: `text.t` title, `text.s` detail, `text.m` identifiers
- Keep to 3 lanes; more means two diagrams
- Add `viewBox` height as lanes grow; the width stays 940
- Every pin has a card; every unverified box or edge has a pin or a `Not verified:` line
