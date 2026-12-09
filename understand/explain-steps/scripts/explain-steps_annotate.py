#!/usr/bin/env python3
import importlib.util
import sys
from pathlib import Path


def main(argv):
    if argv and argv[0] in ("-h", "--help"):
        print(USAGE)
        return 0
    if len(argv) != 1:
        print(USAGE, file=sys.stderr)
        return 2
    spec = _lib().load_spec(argv[0])
    _annotate_spec(spec)
    return 0


def _annotate_spec(spec):
    lib = _lib()
    for step in spec["steps"]:
        for image in step.get("images") or []:
            _one_image({"lib": lib, "spec": spec, "image": image})


def _one_image(job):
    lib = job["lib"]
    image = job["image"]
    src = lib.resolve_path(job["spec"], image.get("src"))
    if not src.is_file():
        lib.fail("missing image %s" % src)
    Image = _pillow()[0]
    im = Image.open(src).convert("RGB")
    if image.get("crop"):
        im = im.crop(lib.box_tuple(image["crop"]))
    im = _pad_image(im, lib.pad_tuple(image.get("pad")))
    drawn = {"im": im, "image": image, "origin": _origin(lib, image), "spec": job["spec"]}
    _draw_marks(drawn)
    im = _footer(drawn)
    dest = lib.resolve_path(job["spec"], image.get("out") or src.name)
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.save(dest)
    print(dest, im.size)


def _pad_image(im, pad):
    left, top, right, bottom = pad
    if pad == (0, 0, 0, 0):
        return im
    out = _pillow()[0].new("RGB", (im.width + left + right, im.height + top + bottom), WHITE)
    out.paste(im, (left, top))
    return out


def _origin(lib, image):
    crop = lib.box_tuple(image["crop"]) if image.get("crop") else (0, 0, 0, 0)
    pad = lib.pad_tuple(image.get("pad"))
    return (pad[0] - crop[0], pad[1] - crop[1])


def _draw_marks(job):
    draw = _pillow()[1].Draw(job["im"])
    for mark in job["image"].get("marks") or []:
        _draw_mark({"draw": draw, "mark": mark, "origin": job["origin"]})


def _draw_mark(job):
    shape = job["mark"].get("shape") or "rect"
    if shape == "circle":
        _circle(job)
    else:
        _rect(job)
    if job["mark"].get("badge"):
        _badge(job)


def _rect(job):
    box = _shift_box(job["mark"]["box"], job["origin"])
    width = int(job["mark"].get("width") or STROKE)
    radius = int(job["mark"].get("radius") or RADIUS)
    job["draw"].rounded_rectangle(box, radius=radius, outline=_ink(job), width=width)


def _circle(job):
    mark = job["mark"]
    ox, oy = job["origin"]
    cx = int(mark["cx"]) + ox
    cy = int(mark["cy"]) + oy
    rx = int(mark.get("rx") or mark.get("r") or RADIUS)
    ry = int(mark.get("ry") or rx)
    width = int(mark.get("width") or STROKE)
    job["draw"].ellipse([cx - rx, cy - ry, cx + rx, cy + ry], outline=_ink(job), width=width)


def _badge(job):
    badge = job["mark"]["badge"]
    ox, oy = job["origin"]
    cx = int(badge["x"]) + ox
    cy = int(badge["y"]) + oy
    rad = int(badge.get("rad") or BADGE_RAD)
    draw = job["draw"]
    draw.ellipse([cx - rad - RING, cy - rad - RING, cx + rad + RING, cy + rad + RING], fill=WHITE)
    draw.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=_ink(job))
    font = _typeface("bold", int(rad * BADGE_FONT))
    draw.text((cx, cy - rad * BADGE_NUDGE), str(badge.get("n") or 1), font=font, fill=WHITE, anchor="mm")


def _footer(job):
    text = job["image"].get("attribution")
    if not text:
        return job["im"]
    im = job["im"]
    Image, ImageDraw = _pillow()[:2]
    font = _footer_font({"spec": job["spec"], "text": text, "width": im.width})
    size = font.size
    pad = int(size * FOOTER_PAD)
    out = Image.new("RGB", (im.width, im.height + size + pad * 2), WHITE)
    out.paste(im, (0, 0))
    ImageDraw.Draw(out).text((im.width // 2, im.height + pad + size // 2), text, font=font, fill=FOOTER_FILL, anchor="mm")
    return out


def _footer_font(job):
    ImageFont = _pillow()[2]
    path = _lib().font_path(job["spec"], "italic")
    size = max(FOOTER_MIN, int(job["width"] * FOOTER_RATIO))
    font = ImageFont.truetype(path, size)
    limit = job["width"] - FOOTER_INSET
    while size > 1 and _text_width(font, job["text"]) > limit:
        size -= 1
        font = ImageFont.truetype(path, size)
    return font


def _text_width(font, text):
    if hasattr(font, "getlength"):
        return font.getlength(text)
    box = font.getbbox(text)
    return box[2] - box[0]


def _ink(job):
    return _lib().mark_rgb(job["mark"])


def _shift_box(box, origin):
    ox, oy = origin
    x1, y1, x2, y2 = [int(part) for part in box]
    return [x1 + ox, y1 + oy, x2 + ox, y2 + oy]


def _typeface(kind, size):
    return _pillow()[2].truetype(_lib().font_path({}, kind), size)


def _pillow():
    try:
        from PIL import Image, ImageDraw, ImageFont
        return Image, ImageDraw, ImageFont
    except ImportError:
        print("needs Pillow", file=sys.stderr)
        sys.exit(1)


def _lib():
    path = Path(__file__).with_name("explain-steps_lib.py")
    spec = importlib.util.spec_from_file_location("explain_steps_lib", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


USAGE = """Usage: explain-steps_annotate.py SPEC.json|SPEC.yaml
Read a step spec. Crop, pad, and draw marks with numbered badges.
Marks and crop are source-image pixels. Pad is extra canvas so badges sit outside content.
Other pixels stay unchanged. Writes each images[].out PNG.
Exit: 0 ok, 1 missing file or Pillow, 2 usage.

Spec: title, fonts, sources[], steps[].
  steps[].text kind=go|warn|issue
  steps[].images[].src out crop pad role caption attribution
  steps[].images[].marks[] shape=rect|circle kind=go|warn|issue (default go)
    rect: box [x1,y1,x2,y2] width radius badge
    circle: cx cy rx ry width badge
    badge: n x y rad
"""

WHITE = (255, 255, 255)
FOOTER_FILL = (90, 90, 90)
STROKE = 7
RADIUS = 16
BADGE_RAD = 22
RING = 4
BADGE_FONT = 1.35
BADGE_NUDGE = 0.06
FOOTER_MIN = 16
FOOTER_RATIO = 0.026
FOOTER_PAD = 0.6
FOOTER_INSET = 8

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
