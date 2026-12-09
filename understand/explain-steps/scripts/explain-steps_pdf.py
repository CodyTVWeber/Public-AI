#!/usr/bin/env python3
import importlib.util
import sys
from pathlib import Path


def main(argv):
    opts = _args(argv)
    if opts is None:
        print(USAGE, file=sys.stderr)
        return 2
    if opts.get("help"):
        print(USAGE)
        return 0
    spec = _lib().load_spec(opts["spec"])
    out = Path(opts["out"] or spec.get("out") or Path(opts["spec"]).with_suffix(".pdf"))
    _write_pdf(spec, out)
    print(out)
    return 0


def _args(argv):
    if argv and argv[0] in ("-h", "--help"):
        return {"help": True}
    spec = None
    out = None
    rest = list(argv)
    while rest:
        token = rest.pop(0)
        if token == "--out" and rest:
            out = rest.pop(0)
        elif token.startswith("-"):
            return None
        elif spec is None:
            spec = token
        else:
            return None
    return {"spec": spec, "out": out} if spec else None


def _write_pdf(spec, out):
    pack = _reportlab()
    canvas, _reader_cls, pdfmetrics, TTFont, pagesize = pack
    _fonts({"pdfmetrics": pdfmetrics, "TTFont": TTFont, "spec": spec})
    pdf = canvas.Canvas(str(out), pagesize=pagesize)
    pdf.setTitle(spec["title"])
    total = len(spec["steps"])
    for index, step in enumerate(spec["steps"], 1):
        _page({"pdf": pdf, "spec": spec, "step": step, "index": index, "total": total, "page": pagesize})
        pdf.showPage()
    out.parent.mkdir(parents=True, exist_ok=True)
    pdf.save()


def _page(job):
    _header(job)
    images = job["step"].get("images") or []
    view = {
        "pdf": job["pdf"],
        "spec": job["spec"],
        "step": job["step"],
        "page": job["page"],
        "top": _step_text(job),
        "images": images,
        "paths": [_image_path(job, image) for image in images],
    }
    if len(view["paths"]) >= 2:
        _pair(view)
        return
    if view["paths"]:
        _single(view)


def _header(job):
    pdf = job["pdf"]
    w, h = job["page"]
    pdf.setFillColorRGB(*DARK)
    pdf.setFont("DVB", TITLE_SIZE)
    pdf.drawString(MARGIN, h - TITLE_Y, job["spec"]["title"])
    pdf.setStrokeColorRGB(*DARK)
    pdf.setLineWidth(LINE)
    pdf.line(MARGIN, h - RULE_Y, w - MARGIN, h - RULE_Y)
    pdf.setFillColorRGB(*GREY)
    pdf.setFont("DV", FOOT_SIZE)
    pdf.drawRightString(w - MARGIN, PAGE_NUM_Y, "Page %s of %s" % (job["index"], job["total"]))


def _step_text(job):
    pdf = job["pdf"]
    w, h = job["page"]
    y = h - STEP_Y
    pdf.setFillColorRGB(*_lib().mark_rgb01({"kind": job["step"].get("kind")}))
    pdf.circle(MARGIN + BADGE, y - BADGE + BADGE_LIFT, BADGE, fill=1, stroke=0)
    pdf.setFillColorRGB(1, 1, 1)
    pdf.setFont("DVB", BADGE_FONT)
    pdf.drawCentredString(MARGIN + BADGE, y - BADGE - BADGE_NUDGE, str(job["index"]))
    tx = MARGIN + BADGE * 2 + TEXT_GAP
    lines = _wrap({"text": job["step"]["text"], "font": "DVB", "size": TEXT_SIZE, "width": w - MARGIN - tx})
    pdf.setFillColorRGB(*DARK)
    pdf.setFont("DVB", TEXT_SIZE)
    yy = y - TEXT_SIZE + TEXT_LIFT
    for line in lines:
        pdf.drawString(tx, yy, line)
        yy -= TEXT_SIZE * LINE_HEIGHT
    return min(y - BADGE * 2 - AFTER_BADGE, yy + TEXT_SIZE * LINE_HEIGHT - AFTER_TEXT)


def _single(job):
    pdf = job["pdf"]
    w, h = job["page"]
    path = job["paths"][0]
    image = job["images"][0]
    note = job["step"].get("note") or image.get("caption") or ""
    box_h = job["top"] - BOTTOM - (NOTE_GAP if note else 0)
    iw, ih = _fit(path, {"w": w - MARGIN * 2, "h": box_h, "max_scale": image.get("max_scale")})
    x = (w - iw) / 2
    iy = job["top"] - (box_h + ih) / 2
    pdf.drawImage(_reader(path), x, iy, iw, ih, mask="auto")
    if note:
        pdf.setFillColorRGB(*DARK)
        pdf.setFont("DV", NOTE_SIZE)
        pdf.drawCentredString(w / 2, iy - NOTE_Y, note)


def _pair(job):
    pdf = job["pdf"]
    w, h = job["page"]
    paths, images, top = job["paths"], job["images"], job["top"]
    h_av = top - BOTTOM - CAP_H
    sizes = _pair_sizes({"left": _open(paths[0]), "right": _open(paths[1]), "avail_w": w - MARGIN * 2 - PAIR_GAP, "h_av": h_av})
    x1 = (w - (sizes[0] + PAIR_GAP + sizes[2])) / 2
    x2 = x1 + sizes[0] + PAIR_GAP
    _caption({"pdf": pdf, "image": images[0], "x": x1 + sizes[0] / 2, "y": top - CAP_OFF})
    _caption({"pdf": pdf, "image": images[1], "x": x2 + sizes[2] / 2, "y": top - CAP_OFF})
    pdf.drawImage(_reader(paths[0]), x1, top - CAP_H - (h_av + sizes[1]) / 2, sizes[0], sizes[1], mask="auto")
    pdf.drawImage(_reader(paths[1]), x2, top - CAP_H - (h_av + sizes[3]) / 2, sizes[2], sizes[3], mask="auto")


def _pair_sizes(job):
    left, right = job["left"], job["right"]
    r1 = left.height / left.width
    r2 = right.height / right.width
    w1 = min(job["avail_w"] * r2 / (r1 + r2), job["h_av"] / r1)
    w2 = min(job["avail_w"] - w1, job["h_av"] / r2)
    return (w1, w1 * r1, w2, w2 * r2)


def _caption(job):
    text = _lib().caption_for(job["image"])
    if not text:
        return
    job["pdf"].setFillColorRGB(*GREY)
    job["pdf"].setFont("DVB", CAP_SIZE)
    job["pdf"].drawCentredString(job["x"], job["y"], text)


def _image_path(job, image):
    lib = _lib()
    path = lib.resolve_path(job["spec"], image.get("out") or image.get("src"))
    if not path.is_file():
        lib.fail("missing annotated image %s" % path)
    return path


def _fit(path, box):
    im = _open(path)
    scale = min(box["w"] / im.width, box["h"] / im.height)
    if box.get("max_scale"):
        scale = min(scale, float(box["max_scale"]))
    return im.width * scale, im.height * scale


def _wrap(job):
    metrics = _reportlab()[2]
    words = job["text"].split()
    lines = []
    cur = ""
    for word in words:
        trial = (cur + " " + word).strip()
        if metrics.stringWidth(trial, job["font"], job["size"]) <= job["width"]:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def _fonts(job):
    lib = _lib()
    job["pdfmetrics"].registerFont(job["TTFont"]("DV", lib.font_path(job["spec"], "regular")))
    job["pdfmetrics"].registerFont(job["TTFont"]("DVB", lib.font_path(job["spec"], "bold")))
    job["pdfmetrics"].registerFont(job["TTFont"]("DVI", lib.font_path(job["spec"], "italic")))


def _open(path):
    from PIL import Image
    return Image.open(path)


def _reader(path):
    return _reportlab()[1](str(path))


def _reportlab():
    loaded = _load_reportlab()
    if loaded is None:
        print("needs reportlab", file=sys.stderr)
        sys.exit(1)
    return loaded


def _load_reportlab():
    try:
        from reportlab.lib.pagesizes import landscape, letter
        from reportlab.lib.utils import ImageReader
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
        from reportlab.pdfgen import canvas
        return canvas, ImageReader, pdfmetrics, TTFont, landscape(letter)
    except ImportError:
        return None


def _lib():
    path = Path(__file__).with_name("explain-steps_lib.py")
    spec = importlib.util.spec_from_file_location("explain_steps_lib", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


USAGE = """Usage: explain-steps_pdf.py SPEC.json|SPEC.yaml [--out FILE.pdf]
US Letter landscape, one step per page: number, text, images.
Two images sit side by side as On your phone / On your computer when role or caption says so.
Exit: 0 ok, 1 missing file or reportlab, 2 usage.
"""

MARGIN = 40
DARK = (0.1, 0.1, 0.1)
GREY = (0.35, 0.35, 0.35)
TITLE_SIZE = 15
TITLE_Y = 42
RULE_Y = 52
LINE = 2
FOOT_SIZE = 10
PAGE_NUM_Y = 24
STEP_Y = 80
BADGE = 24
BADGE_LIFT = 6
BADGE_FONT = 28
BADGE_NUDGE = 3
TEXT_GAP = 18
TEXT_SIZE = 24
TEXT_LIFT = 4
LINE_HEIGHT = 1.3
AFTER_BADGE = 10
AFTER_TEXT = 18
BOTTOM = 50
NOTE_GAP = 36
NOTE_SIZE = 20
NOTE_Y = 36
PAIR_GAP = 30
CAP_H = 28
CAP_OFF = 19
CAP_SIZE = 17

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
