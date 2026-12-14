#!/usr/bin/env python3
import importlib.util
import json
import os
import sys
from pathlib import Path


def main(argv):
    if argv and argv[0] in ("-h", "--help"):
        print(LIB_USAGE)
        return 0
    if argv[:1] == ["sources"] and len(argv) == SOURCES_ARITY:
        wrote = write_sources(load_spec(argv[1]), argv[2])
        if wrote:
            print(wrote)
        return 0
    print(LIB_USAGE, file=sys.stderr)
    return 2


def load_spec(path):
    file = Path(path)
    if not file.is_file():
        fail("missing spec %s" % path)
    data = parse_text(file.name, file.read_text(encoding="utf8"))
    loaded = require_spec(data)
    return {**loaded, "_root": str(file.parent.resolve())}


def parse_text(name, text):
    lower = name.lower()
    stripped = text.lstrip()
    if lower.endswith(".yaml") or lower.endswith(".yml"):
        if stripped.startswith("{") or stripped.startswith("["):
            return json.loads(text)
        return load_py("explain-steps_yaml.py").parse_yaml(text)
    return json.loads(text)


def require_spec(data):
    if not isinstance(data, dict):
        fail("spec must be an object")
    if not str(data.get("title") or "").strip():
        fail("spec needs title")
    steps = data.get("steps")
    if not isinstance(steps, list) or not steps:
        fail("spec needs steps")
    return {**data, "steps": [_with_images(step) for step in steps]}


def write_sources(spec, dest):
    rows = spec.get("sources") or []
    if not rows:
        return None
    lines = [_source_line(row) for row in rows]
    path = Path(dest)
    path.write_text("\n".join(lines) + "\n", encoding="utf8")
    return str(path)


def font_path(spec, kind):
    chosen = ((spec.get("fonts") or {}).get(kind) or "").strip()
    if chosen and Path(chosen).is_file():
        return chosen
    for folder, name in _font_candidates(kind):
        hit = _font_in(folder, name)
        if hit:
            return hit
    if kind == "italic":
        return font_path(spec, "regular")
    fail("missing font %s" % kind)


def resolve_path(spec, rel):
    if not rel:
        fail("missing path")
    path = Path(rel)
    if path.is_absolute():
        return path
    return Path(spec["_root"]) / rel


def pad_tuple(value):
    if not value:
        return (0, 0, 0, 0)
    if isinstance(value, dict):
        return (
            int(value.get("left") or 0),
            int(value.get("top") or 0),
            int(value.get("right") or 0),
            int(value.get("bottom") or 0),
        )
    nums = [int(part) for part in value]
    if len(nums) != PAD_LEN:
        fail("pad needs four numbers")
    return tuple(nums)


def box_tuple(value):
    nums = [int(part) for part in value]
    if len(nums) != PAD_LEN:
        fail("box needs four numbers")
    return tuple(nums)


def caption_for(image):
    if image.get("caption"):
        return image["caption"]
    return ROLE_CAPTION.get(image.get("role") or "", "")


def mark_rgb01(mark):
    return tuple(part / RGB_MAX for part in mark_rgb(mark))


def mark_rgb(mark):
    return MARK_KIND[mark_kind(mark)]


def mark_kind(mark):
    raw = _kind_raw(mark)
    if raw not in MARK_KIND:
        fail("mark kind must be go, warn, or issue")
    return raw


def load_py(name):
    path = Path(__file__).with_name(name)
    spec = importlib.util.spec_from_file_location(path.stem.replace("-", "_"), path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _kind_raw(mark):
    value = (mark or {}).get("kind") or DEFAULT_KIND
    return str(value).strip().lower()


def _with_images(step):
    if not isinstance(step, dict) or not str(step.get("text") or "").strip():
        fail("each step needs text")
    images = step.get("images")
    if images is None:
        return {**step, "images": []}
    if not isinstance(images, list):
        fail("images must be a list")
    return step


def fail(message):
    print(message, file=sys.stderr)
    sys.exit(1)


def _source_line(row):
    vendor = str(row.get("vendor") or "").strip()
    url = str(row.get("url") or "").strip()
    note = str(row.get("note") or "").strip()
    head = " — ".join([part for part in (vendor, url) if part])
    if note:
        return "%s\n  %s" % (head, note) if head else note
    return head or "source"


def _font_candidates(kind):
    chosen = os.environ.get("EXPLAIN_STEPS_FONT_DIR") or ""
    pairs = [(chosen, FONT_FILES[kind])]
    pairs.append((DEJAVU_DIR, FONT_FILES[kind]))
    pairs.append((MACOS_FONT_DIR, MACOS_FONT_FILES[kind]))
    return pairs


def _font_in(folder, name):
    if not folder:
        return None
    path = Path(folder) / name
    return str(path) if path.is_file() else None


DEJAVU_DIR = "/usr/share/fonts/truetype/dejavu"
FONT_FILES = {
    "regular": "DejaVuSans.ttf",
    "bold": "DejaVuSans-Bold.ttf",
    "italic": "DejaVuSansMono-Oblique.ttf",
}
MACOS_FONT_DIR = "/System/Library/Fonts/Supplemental"
MACOS_FONT_FILES = {
    "regular": "Arial.ttf",
    "bold": "Arial Bold.ttf",
    "italic": "Arial Italic.ttf",
}
ROLE_CAPTION = {"phone": "On your phone", "computer": "On your computer"}
DEFAULT_KIND = "go"
RGB_MAX = 255.0
GO_RGB = (16, 160, 80)
WARN_RGB = (230, 126, 34)
ISSUE_RGB = (200, 32, 32)
MARK_KIND = {"go": GO_RGB, "warn": WARN_RGB, "issue": ISSUE_RGB}
PAD_LEN = 4
SOURCES_ARITY = 3
LIB_USAGE = """Usage: explain-steps_lib.py sources SPEC.json|SPEC.yaml DEST
Write SOURCES from spec.sources. Exit: 0 ok, 1 bad spec, 2 usage.
"""

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
