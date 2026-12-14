import os
from pathlib import Path

REGULAR = "regular"
BOLD = "bold"
ITALIC = "italic"
SEARCH = (
    (None, {REGULAR: "DejaVuSans.ttf", BOLD: "DejaVuSans-Bold.ttf", ITALIC: "DejaVuSansMono-Oblique.ttf"}),
    ("/usr/share/fonts/truetype/dejavu", {REGULAR: "DejaVuSans.ttf", BOLD: "DejaVuSans-Bold.ttf", ITALIC: "DejaVuSansMono-Oblique.ttf"}),
    ("/System/Library/Fonts/Supplemental", {REGULAR: "Arial.ttf", BOLD: "Arial Bold.ttf", ITALIC: "Arial Italic.ttf"}),
)


def find_font(kind):
    for folder, names in SEARCH:
        hit = _font_in(folder or os.environ.get("EXPLAIN_STEPS_FONT_DIR") or "", names[kind])
        if hit:
            return hit
    return None


def _font_in(folder, name):
    if not folder:
        return None
    path = Path(folder) / name
    return str(path) if path.is_file() else None
