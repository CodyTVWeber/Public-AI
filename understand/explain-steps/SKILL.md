---
name: explain-steps
description: >
  Illustrated step-by-step explainer PDF for a non-technical person.
  Use when asked for a how-to PDF, screenshot guide, or numbered phone-and-computer steps.
argument-hint: "[topic]"
min-tier: standard
---

# Explain steps

One action per step. One image per step. US Letter landscape PDF. Never generate images. Never click the action on a live screen (stop before Turn on). Do not commit screenshots or the PDF to this pack.

## 1. Words

Plain words. One action per step. Spec JSON or YAML: `title`, `steps[].text`, `sources`. Schema: `scripts/explain-steps_annotate.py --help`.

## 2. Screens

Read-only screenshots of the real screens. Cannot reach a screen safely → vendor official help or app-store image, caption `Example screens from <vendor>'s help page`, row in `SOURCES`. Never generate pixels.

## 3. Annotate

`PYTHON=... scripts/explain-steps_annotate.py SPEC`. Pillow: thick circle or rounded box, numbered badge. Each mark has `kind` (default go). Colors: [density](../../shared/density.md). Crop to the region. Pad so badges sit outside the content. Do not change other pixels. Marks and crop are source-image pixels.

## 4. PDF

`scripts/explain-steps_pdf.py SPEC --out FILE.pdf`. One step per page: big step number, step text, phone and computer images side by side, captions `On your phone` / `On your computer`.

## 5. Look

`scripts/explain-steps_build.sh SPEC --out FILE.pdf` annotates, writes the PDF and `SOURCES`, renders pages with pdftoppm. Read every page PNG. Fix overflow or a missed target. `scripts/explain-steps_check.sh FILE.pdf --pages N`.

## 6. Deliver

PDF path plus a short cover note that points at it. Never git-add png, jpg, jpeg, webp, pdf, or ppm from a run.

Needs Pillow and reportlab on `PYTHON` (or `python3`). Related: [`explain-code`](../explain-code/SKILL.md) for a bug path. [`presentation`](../../writing/presentation/SKILL.md) for a talk deck.
