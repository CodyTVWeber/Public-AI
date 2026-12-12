# Styled PDF JS port

Python under `vendor/styled-pdf` draws the letter layout from the JSON model. `styled.mjs` starts that process with the model on stdin. `render.py` maps the model onto `draw.py`. Fonts live in `vendor/styled-pdf/fonts` (SIL OFL). `MORNING_BRIEF_FONT_DIR` selects another directory. `MORNING_BRIEF_PYTHON` selects the interpreter that has reportlab. `MORNING_BRIEF_TZ` selects the timezone name; the default is UTC.

A JS port of this layout:

1. Reimplement `draw.py` on a JS PDF canvas. Keep glyph sizes, colors, and y-order.
2. Move the mapping in `render.py` into JS next to that canvas.
3. Point `renderStyled` at the JS entry. Drop the subprocess. Keep the JSON model.

Do not call a renderer outside this pack.
