#!/usr/bin/env python3
from __future__ import annotations

import math
import os
import re
from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from reportlab.lib.colors import Color, white
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

DIR = Path(__file__).resolve().parent

def _zone():
    name = os.environ.get("MORNING_BRIEF_TZ") or "UTC"
    try:
        return ZoneInfo(name)
    except Exception:
        return ZoneInfo("UTC")

CT = _zone()

def _font_dir():
    env = os.environ.get("MORNING_BRIEF_FONT_DIR")
    if env:
        return Path(env)
    here = DIR / "fonts"
    if here.exists():
        return here
    return DIR / "fonts"

FONT_DIR = _font_dir()

class _EmptyRules:
    def reset_cache(self):
        return None
    def get_rules(self):
        return {}
    def identity(self):
        return {"name": "", "place": ""}
    def rule_matches(self, rule, low, raw=""):
        return False

_lr = _EmptyRules()

def _hide_event(event):
    return False

INK = Color(0.14, 0.16, 0.20)
MUTED = Color(0.40, 0.42, 0.46)
RULE = Color(0.78, 0.80, 0.84)
ACCENT = Color(0.55, 0.28, 0.22)
BAND = Color(0.94, 0.95, 0.96)
TODAY_BG = Color(0.96, 0.92, 0.90)
RAIN_BG = Color(0.93, 0.94, 0.96)

PAGE_W, PAGE_H = letter
ML, MR = 0.52 * inch, 0.52 * inch
MT = 0.38 * inch
FOOTER_TOP = 0.32 * inch
CW = PAGE_W - ML - MR

TODAY_SIZE = 12.5
WEEK_SIZE = 11
ALSO_SIZE = 8.5
TODAY_LINE = 17.0
WEEK_LINE = 14.4
ALSO_LINE = 11.2

# Hired-Out To-Dos typography — keep together so the section is easy to adjust.
HIRE_TITLE_SIZE = 10
HIRE_LINE = 13.0
HIRE_DETAIL_SIZE = 7.5
HIRE_DETAIL_LINE = 9.4
HIRE_COST_SIZE = 8.5
HIRE_CHIP = "hire-out"

_WEEKDAY_ONLY = re.compile(
    r"\b(mortgage|bank|call |phone |office|insurance|dmv|notary|"
    r"post office|county|clerk's|pharmacy|doctor|dentist|ortho|"
    r"tax pro|cpa|payroll|business hours)",
    re.I,
)


MD_LINK = re.compile(r"\[([^\]]*)\]\([^)]+\)")
SCORE_LINK = re.compile(r"\[score\s+([0-9.]+)\]\(([^)]+)\)")
BARE_URL = re.compile(r"https?://[^\s\]\)]+")
BOLD = re.compile(r"\*\*([^*]+)\*\*")
PRIORITY_PREFIX = re.compile(r"^\s*\*\*(high|medium|low|HIGH)\*\*\s*", re.I)
_PRIORITY_RANK = {"high": 0, "medium": 1, "low": 2}


def _priority_from_todo_field(todo_priority) -> str | None:
    if todo_priority is None:
        return None
    if isinstance(todo_priority, str):
        label = todo_priority.strip().lower()
        if label in _PRIORITY_RANK:
            return label
        try:
            todo_priority = float(label)
        except ValueError:
            return None
    try:
        val = float(todo_priority)
    except (TypeError, ValueError):
        return None
    if val >= 2:
        return "high"
    if val >= 1.5:
        return "medium"
    if val >= 1:
        return "low"
    return None


def todo_priority_label(task_text: str, todo_priority: float | str | None = None) -> str | None:
    """to-do high/medium/low from the task title prefix or API priority field."""
    m = PRIORITY_PREFIX.match(task_text or "")
    if m:
        return m.group(1).lower()
    return _priority_from_todo_field(todo_priority)


def _todo_priority_rank(label: str | None) -> int:
    if not label:
        return 3
    return _PRIORITY_RANK.get(label.lower(), 3)


def score_chip_label(item: "Item") -> str:
    if item.unscored or item.score is None:
        if item.todo_priority:
            return f"{item.todo_priority} unscored"
        return "unscored"
    return f"{item.score:.0f}"
ISO_DATE = re.compile(r"\b(20\d{2})-(\d{2})-(\d{2})\b")
HIDE_UNTIL = re.compile(r"hide-until:(\d{4}-\d{2}-\d{2})")
MDY_DATE = re.compile(r"\b(\d{1,2})/(\d{1,2})/(20\d{2})\b")
DOW_DATE = re.compile(
    r"\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(\d{1,2})/(\d{1,2})(?:/(20\d{2}))?\b", re.I,
)
AIM_DATE = re.compile(
    r"\baim\s+(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)?\s*(\d{1,2})/(\d{1,2})(?:/(20\d{2}))?\b", re.I,
)
STOP_H2 = {"Closed", "Done"}

GLYPH_FIX = str.maketrans({"\u2192": " to ", "\u2190": " from ", "\u00a0": " "})


def safe(text: str) -> str:
    return text.translate(GLYPH_FIX).replace("  to ", " to ")


def register_fonts() -> None:
    pdfmetrics.registerFont(TTFont("Atkinson", str(FONT_DIR / "Atkinson Hyperlegible/AtkinsonHyperlegible-Regular.ttf")))
    pdfmetrics.registerFont(TTFont("AtkinsonBold", str(FONT_DIR / "Atkinson Hyperlegible/AtkinsonHyperlegible-Bold.ttf")))
    pdfmetrics.registerFont(TTFont("CrimsonBold", str(FONT_DIR / "Crimson Text/CrimsonText-Bold.ttf")))
    pdfmetrics.registerFont(TTFont("CrimsonSemi", str(FONT_DIR / "Crimson Text/CrimsonText-SemiBold.ttf")))


# ---------------------------------------------------------------------------
# Fetch (unchanged contract)
# ---------------------------------------------------------------------------

def _as_ct(iso: str) -> datetime:
    return datetime.fromisoformat(iso).astimezone(CT)


def _pop(period: dict) -> int | None:
    val = (period.get("probabilityOfPrecipitation") or {}).get("value")
    return None if val is None else int(val)


def _fmt_time(dt: datetime) -> str:
    return f"{dt.strftime('%-I')} {dt.strftime('%p')}"


def _wind_nums(text: str) -> list[int]:
    return [int(x) for x in re.findall(r"\d+", text or "")]


DETAILED_WX_DAYS = 7
WX_LEVELS = ("full", "medium", "tight", "compact")
WX_MIN_HEIGHT = {"full": 227, "medium": 146, "tight": 103, "compact": 84}
WX_DETAILED_MIN = {"full": 227, "medium": 135, "tight": 95, "compact": 76}
WX_DETAILED_MAX = {"full": 227, "medium": 146, "tight": 103, "compact": 84}
WX_COMPACT_ROW = {"full": 0, "medium": 0, "tight": 0, "compact": 0}
WX_ROW_GAP = 5
WX_TODAY_WIDTH_RATIO = 1.22
WX_STYLES = ("A", "B", "C", "classic")
WX_STYLE_DETAILED_H = {"A": 227.0, "B": 76.0, "C": 52.0}
WX_STYLE_COMPACT_H = 50.0
WX_CLASSIC_MIN_HEIGHT = {"full": 154, "medium": 118, "tight": 62, "compact": 46}
WX_CLASSIC_DETAILED_MIN = {"full": 100, "medium": 70, "tight": 62, "compact": 46}
WX_CLASSIC_DETAILED_MAX = {"full": 168, "medium": 96, "tight": 70, "compact": 50}


def normalize_weather_style(style: str | None) -> str:
    s = (style or "A").strip()
    if s == "default":
        return "A"
    if s not in WX_STYLES:
        return "A"
    return s


def weather_style_size(style: str) -> tuple[float, float, float]:
    """Fixed (detailed_row_h, compact_row_h, cards_h) for styles A/B/C. Does not grow."""
    style = normalize_weather_style(style)
    if style not in WX_STYLE_DETAILED_H:
        raise ValueError(f"unknown weather style {style!r}")
    det = float(WX_STYLE_DETAILED_H[style])
    if style == "A":
        return det, 0.0, det
    compact = float(WX_STYLE_COMPACT_H)
    return det, compact, det + float(WX_ROW_GAP) + compact


def choose_weather_level(avail: float, min_height: dict | None = None) -> str:
    """Pick the roomiest weather level whose minimum height fits in *avail* pts."""
    heights = min_height or WX_MIN_HEIGHT
    for level in WX_LEVELS:
        if heights[level] <= avail:
            return level
    return "compact"


def weather_block_size(avail: float, *, classic: bool = False) -> tuple[str, float, float, float]:
    """Return (level, detailed_row_h, compact_row_h, cards_h).

    Default (A) sizing is a single 7-day row and does not grow past the row cap.
    Classic may grow days 1–3 into leftover space, as the old tall cards did.
    """
    det_min = WX_CLASSIC_DETAILED_MIN if classic else WX_DETAILED_MIN
    det_max = WX_CLASSIC_DETAILED_MAX if classic else WX_DETAILED_MAX
    min_h = WX_CLASSIC_MIN_HEIGHT if classic else WX_MIN_HEIGHT
    level = choose_weather_level(avail, min_h)
    compact_h = float(WX_COMPACT_ROW[level])
    gap = float(WX_ROW_GAP) if compact_h else 0.0
    base = det_min[level] + gap + compact_h
    leftover = max(0.0, avail - base)
    detailed_h = min(float(det_max[level]), det_min[level] + leftover)
    cards_h = detailed_h + gap + compact_h
    return level, detailed_h, compact_h, cards_h


def _cal_events(cal: dict | None, d: date) -> list[dict]:
    if not cal:
        return []
    key = f"{d.month}/{d.day}"
    for day in cal.get("days") or []:
        if day.get("date") == key:
            return list(day.get("events") or [])
    return []


def _short_wx(day: dict) -> str:
    short = day.get("day_short") or "—"
    return (short.replace("then ", "").replace("Patchy Fog ", "Fog, ")
            .replace("Widespread ", "").replace("Mostly Sunny", "M. Sunny")
            .replace("Partly Cloudy", "P. Cloudy").replace("Mostly Clear", "M. Clear"))


def _wind_line(day: dict) -> str:
    direction = (day.get("wind_dir") or "").strip()
    speed = (day.get("wind") or "").strip()
    gust = day.get("gust")
    nums = _wind_nums(speed)
    sustained = max(nums) if nums else None
    core = " ".join(p for p in (direction, speed) if p)
    if gust and (sustained is None or gust > sustained + 2):
        if core:
            return f"{core}, gusts {gust}"
        return f"gusts {gust}"
    return core


def _rain_line(weather: dict, d: date) -> str:
    wins = [w for w in weather.get("rain") or [] if w["date"] == d]
    if not wins:
        return ""
    bits = [f"{w['window'].replace('-', '–')}, {w['pop']}%" for w in wins]
    return "Rain: " + "; ".join(bits) + "."


def _alert_text(a: dict) -> str:
    ev = a.get("event") or "Alert"
    ends = a.get("ends")
    if ends:
        return f"{ev} until {_fmt_time(ends)}."
    return ev + "."


def _alert_covers(a: dict, d: date, brief_date: date) -> bool:
    start = a.get("starts")
    end = a.get("ends")
    start_d = start.date() if start else brief_date
    end_d = end.date() if end else start_d
    return start_d <= d <= end_d


def _headline_wx(day: dict) -> str:
    """Prefer the first sentence of the detailed forecast (morning-brief style)."""
    det = (day.get("day_detailed") or "").strip()
    if det:
        sent = det.split(".")[0].strip()
        if sent:
            sent = re.sub(r"(?i)\b(\d{1,2})\s*([ap]m)\b",
                          lambda m: f"{m.group(1)}\u00a0{m.group(2).upper()}", sent)
            return sent
    return day.get("day_short") or "—"


# Weather-icon helpers (vector, compact; used by the 7-day row).
_SUN = Color(0.85, 0.58, 0.12)
_CLOUD = Color(0.52, 0.56, 0.62)
_RAIN_INK = Color(0.28, 0.42, 0.62)
_STORM = Color(0.38, 0.32, 0.55)
_FOG = Color(0.62, 0.64, 0.68)
_SNOW = Color(0.55, 0.62, 0.72)


def _wx_kind(day: dict) -> str:
    t = " ".join(filter(None, [
        day.get("day_short") or "",
        day.get("day_detailed") or "",
        day.get("night_short") or "",
    ])).lower()
    if any(k in t for k in ("thunder", "storm", "t-storm")):
        return "storm"
    if any(k in t for k in ("snow", "sleet", "flurries")):
        return "snow"
    if "fog" in t:
        return "fog"
    raining = any(k in t for k in ("rain", "shower", "drizzle"))
    cloudy = any(k in t for k in ("cloud", "overcast"))
    clear = any(k in t for k in ("sunny", "clear"))
    if raining and (cloudy or "partly" in t or not clear):
        return "rain-cloud"
    if raining:
        return "rain"
    if "mostly cloudy" in t or "overcast" in t:
        return "cloud"
    if "partly" in t or (cloudy and clear):
        return "partly"
    if clear:
        return "sun"
    return "cloud"


def _draw_wx_icon(c, cx, cy, r, kind: str) -> None:
    """Draw a small weather glyph centered at (cx, cy) with radius r."""
    c.saveState()
    if kind == "sun":
        c.setFillColor(_SUN)
        c.setStrokeColor(_SUN)
        c.setLineWidth(max(0.6, r * 0.12))
        c.circle(cx, cy, r * 0.42, fill=1, stroke=0)
        for i in range(8):
            a = i * math.pi / 4
            c.line(cx + math.cos(a) * r * 0.58, cy + math.sin(a) * r * 0.58,
                   cx + math.cos(a) * r * 0.92, cy + math.sin(a) * r * 0.92)
    elif kind == "partly":
        c.setFillColor(_SUN)
        c.setStrokeColor(_SUN)
        c.setLineWidth(max(0.5, r * 0.10))
        sx, sy = cx - r * 0.22, cy + r * 0.22
        c.circle(sx, sy, r * 0.32, fill=1, stroke=0)
        for i in range(5):
            a = -0.4 + i * 0.7
            c.line(sx + math.cos(a) * r * 0.42, sy + math.sin(a) * r * 0.42,
                   sx + math.cos(a) * r * 0.72, sy + math.sin(a) * r * 0.72)
        c.setFillColor(_CLOUD)
        c.roundRect(cx - r * 0.85, cy - r * 0.45, r * 1.5, r * 0.62, r * 0.28, fill=1, stroke=0)
        c.circle(cx - r * 0.28, cy - r * 0.02, r * 0.38, fill=1, stroke=0)
        c.circle(cx + r * 0.28, cy - r * 0.08, r * 0.32, fill=1, stroke=0)
    elif kind in ("cloud", "fog"):
        col = _FOG if kind == "fog" else _CLOUD
        c.setFillColor(col)
        c.roundRect(cx - r * 0.85, cy - r * 0.35, r * 1.7, r * 0.7, r * 0.32, fill=1, stroke=0)
        c.circle(cx - r * 0.28, cy + r * 0.08, r * 0.42, fill=1, stroke=0)
        c.circle(cx + r * 0.28, cy + r * 0.02, r * 0.36, fill=1, stroke=0)
        if kind == "fog":
            c.setStrokeColor(col)
            c.setLineWidth(max(0.6, r * 0.10))
            for i, dy in enumerate((-r * 0.55, -r * 0.75)):
                c.line(cx - r * 0.7 + i * 0.1 * r, cy + dy, cx + r * 0.7, cy + dy)
    elif kind in ("rain", "rain-cloud", "storm"):
        col = _STORM if kind == "storm" else _CLOUD
        c.setFillColor(col)
        c.roundRect(cx - r * 0.85, cy - r * 0.08, r * 1.7, r * 0.62, r * 0.28, fill=1, stroke=0)
        c.circle(cx - r * 0.28, cy + r * 0.28, r * 0.38, fill=1, stroke=0)
        c.circle(cx + r * 0.28, cy + r * 0.22, r * 0.32, fill=1, stroke=0)
        c.setStrokeColor(_STORM if kind == "storm" else _RAIN_INK)
        c.setLineWidth(max(0.7, r * 0.12))
        for dx in (-0.4, -0.05, 0.3):
            c.line(cx + dx * r, cy - r * 0.18, cx + dx * r - r * 0.12, cy - r * 0.72)
        if kind == "storm":
            c.setFillColor(Color(0.92, 0.78, 0.18))
            path = c.beginPath()
            path.moveTo(cx + r * 0.05, cy + r * 0.35)
            path.lineTo(cx - r * 0.18, cy - r * 0.05)
            path.lineTo(cx + r * 0.02, cy - r * 0.05)
            path.lineTo(cx - r * 0.12, cy - r * 0.55)
            path.lineTo(cx + r * 0.28, cy - r * 0.02)
            path.lineTo(cx + r * 0.08, cy - r * 0.02)
            path.close()
            c.drawPath(path, fill=1, stroke=0)
    elif kind == "snow":
        c.setFillColor(_CLOUD)
        c.roundRect(cx - r * 0.85, cy - r * 0.05, r * 1.7, r * 0.6, r * 0.28, fill=1, stroke=0)
        c.circle(cx - r * 0.28, cy + r * 0.28, r * 0.36, fill=1, stroke=0)
        c.setFillColor(_SNOW)
        for dx, dy in ((-0.4, -0.45), (0.0, -0.62), (0.35, -0.48)):
            c.circle(cx + dx * r, cy + dy * r, max(0.7, r * 0.12), fill=1, stroke=0)
    else:
        c.setFillColor(_CLOUD)
        c.circle(cx, cy, r * 0.7, fill=1, stroke=0)
    c.restoreState()


def _fit_text(c, text: str, font: str, size: float, max_w: float) -> str:
    """Trim to max_w, preferring a word boundary, and add an ellipsis if trimmed."""
    if not text or c.stringWidth(text, font, size) <= max_w:
        return text
    ell = "…"
    t = text
    while t and c.stringWidth(t + ell, font, size) > max_w:
        t = t[:-1]
    if " " in t:
        shorter = t.rsplit(" ", 1)[0].rstrip(" ,;:")
        if shorter and c.stringWidth(shorter + ell, font, size) <= max_w:
            t = shorter
    return (t + ell) if t else ell


def _day_notes(weather: dict, day: dict, brief_date: date) -> list[str]:
    notes: list[str] = []
    d = day["date"]
    for a in weather.get("alerts") or []:
        if not _alert_covers(a, d, brief_date):
            continue
        text = _alert_text(a)
        if text and text not in notes:
            notes.append(text)
    lo = day.get("low")
    if d == brief_date:
        if lo is not None and lo <= 32:
            notes.append(f"Freeze tonight, {lo}°.")
        elif lo is not None:
            notes.append(f"No freeze tonight (low {lo}°).")
        for w in weather.get("week") or []:
            if w["date"] > d and (w.get("low") or 99) <= 32:
                when = "night" if w["date"] == brief_date + timedelta(days=1) else w["date"].strftime("%a") + " night"
                if w["date"] == brief_date + timedelta(days=1):
                    when = "Mon night" if w["date"].strftime("%a") == "Mon" else w["date"].strftime("%a") + " night"
                notes.append(f"Freeze {when}, {w['low']}°.")
                break
    elif lo is not None and lo <= 32:
        notes.append(f"Freeze, low {lo}°.")
    return notes


def parse_weather(forecast: dict, hourly: dict, points: dict | None, today: date, source: str) -> dict:
    days: dict[date, dict] = {}
    for p in forecast["properties"]["periods"]:
        start = _as_ct(p["startTime"])
        d = start.date()
        slot = days.setdefault(d, {
            "date": d, "name": p.get("name", ""), "high": None, "low": None,
            "day_short": None, "night_short": None,
        })
        is_day = p.get("isDaytime", start.hour < 18)
        if is_day:
            slot["high"] = p.get("temperature")
            slot["day_short"] = p.get("shortForecast") or ""
            slot["day_detailed"] = p.get("detailedForecast") or ""
            slot["wind"] = p.get("windSpeed") or ""
            slot["wind_dir"] = p.get("windDirection") or ""
            slot["day_pop"] = _pop(p)
            if d == today:
                slot["name"] = "Today"
            elif "Veterans" in (p.get("name") or ""):
                slot["name"] = "Veterans Day"
        else:
            slot["low"] = p.get("temperature")
            slot["night_short"] = p.get("shortForecast") or ""
            slot["night_detailed"] = p.get("detailedForecast") or ""

    rain_by_day: dict[date, list[tuple[datetime, int, str]]] = defaultdict(list)
    for p in hourly.get("properties", {}).get("periods", []):
        st = _as_ct(p["startTime"])
        pop = _pop(p)
        if pop is not None and pop >= 20:
            rain_by_day[st.date()].append((st, pop, p.get("shortForecast") or ""))

    rain_windows = []
    for d, rows in rain_by_day.items():
        rows.sort(key=lambda r: r[0])
        start, end, maxpop, labels = rows[0][0], rows[0][0], rows[0][1], {rows[0][2]}
        for st, pop, sf in rows[1:]:
            if (st - end) <= timedelta(hours=1):
                end, maxpop = st, max(maxpop, pop)
                labels.add(sf)
            else:
                rain_windows.append(_rain_window(d, start, end, maxpop, labels))
                start, end, maxpop, labels = st, st, pop, {sf}
        rain_windows.append(_rain_window(d, start, end, maxpop, labels))

    gusts: dict[date, int] = {}
    for p in hourly.get("properties", {}).get("periods", []):
        st = _as_ct(p["startTime"])
        nums = _wind_nums(p.get("windSpeed") or "")
        if nums:
            gusts[st.date()] = max(gusts.get(st.date(), 0), max(nums))
    for d, slot in days.items():
        if d in gusts:
            slot["gust"] = gusts[d]

    week = []
    for i in range(7):
        d = today + timedelta(days=i)
        week.append(days.get(d, {"date": d, "high": None, "low": None, "day_short": "—", "name": d.strftime("%a")}))

    return {
        "source": source,
        "today": days.get(today, {}),
        "week": week,
        "rain": [w for w in rain_windows if today <= w["date"] <= today + timedelta(days=6)],
        "days": days,
        "alerts": [],
    }


def _rain_window(d: date, start: datetime, end: datetime, maxpop: int, labels: set[str]) -> dict:
    label = " / ".join(sorted(x for x in labels if x))
    window = f"{_fmt_time(start)}-{_fmt_time(end)}" if start != end else _fmt_time(start)
    return {"date": d, "start": start, "end": end, "pop": maxpop, "label": label, "window": window}


# ---------------------------------------------------------------------------
# To-Do parse
# ---------------------------------------------------------------------------

def split_row(line: str) -> list[str] | None:
    s = line.strip()
    if not s.startswith("|"):
        return None
    inner = s[1:]
    if inner.endswith("|"):
        inner = inner[:-1]
    return [c.strip() for c in inner.split("|")]


def heading(line: str) -> tuple[int, str] | None:
    m = re.match(r"^(#{2,4})\s+(.*)", line)
    return (len(m.group(1)), m.group(2).strip()) if m else None


def parse_due_date(text: str) -> date | None:
    if not text:
        return None
    m = ISO_DATE.search(text)
    if m:
        return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    m = MDY_DATE.search(text)
    if m:
        return date(int(m.group(3)), int(m.group(1)), int(m.group(2)))
    return None


def extract_hide_until(text: str) -> tuple[str, date | None]:
    """Strip hide-until:YYYY-MM-DD from any position in the task cell.

    Returns (cleaned task text, first valid hide-until date or None).
    The tag itself is never kept, so it cannot print or affect date detection.
    """
    if not text:
        return text, None
    hide_date = None
    for m in HIDE_UNTIL.finditer(text):
        if hide_date is None:
            try:
                hide_date = date.fromisoformat(m.group(1))
            except ValueError:
                pass
    if not HIDE_UNTIL.search(text):
        return text, hide_date
    cleaned = HIDE_UNTIL.sub("", text)
    cleaned = re.sub(r"[ \t]{2,}", " ", cleaned).strip()
    return cleaned, hide_date


@dataclass
class HireOutItem:
    """One row in the Hired-Out To-Dos section. Extra fields can be added later."""
    title: str
    cost: str = ""
    detail: str = ""
    note: str = ""
    score: float | None = None
    conf: str | None = None
    slug: str | None = None
    unscored: bool = False
    day_tag: str | None = None
    target_day: date | None = None


SCORE_SLUG_RE = re.compile(
    r"(?:)?value-scorer/scores/([A-Za-z0-9._-]+\.md)"
)
HIRE_SCORE_RE = re.compile(
    r"^(?:score\s+)?(\d+(?:\.\d+)?)\b(.*)$", re.I
)


def split_hire_cost(raw: str) -> tuple[str, str]:
    """Return (compact right-aligned cost, leftover detail)."""
    text = (raw or "").strip()
    text = re.sub(r"^Est\.?\s*hire\s*cost\s+", "", text, flags=re.I)
    if not text:
        return "", ""
    m = re.search(
        r"(\$?\s*\d[\d,]*(?:\s*[–-]\s*\d[\d,]*)?)\s*total\b\s*(?:\((.*)\))?\s*$",
        text, re.I,
    )
    if m:
        cost = m.group(1).replace(" ", "")
        if not cost.startswith("$"):
            cost = "$" + cost
        return cost, re.sub(r"\s+", " ", (m.group(2) or "").strip())

    # Parenthetical amounts (e.g. ~$236/board) and "; …" clauses are detail, not the cost.
    parens = [p.strip() for p in re.findall(r"\(([^)]*)\)", text)]
    core = re.sub(r"\s*\([^)]*\)", "", text)
    if ";" in core:
        head, tail = core.split(";", 1)
    else:
        head, tail = core, ""
    head, tail = head.strip(), tail.strip(" ;")
    money = list(re.finditer(r"~?\$\s*\d[\d,]*(?:\s*[–-]\s*\d[\d,]*)?", head))
    detail_bits: list[str] = []

    def _add_detail(part: str) -> None:
        part = re.sub(r"\s+", " ", (part or "").strip(" ;,"))
        if part and part not in detail_bits:
            detail_bits.append(part)

    if len(money) == 1:
        cost = money[0].group(0).replace(" ", "")
        pre = head[:money[0].start()].strip(" :—–-")
        post = head[money[0].end():].strip(" :;,—–-")
        if pre:
            _add_detail(pre)
        if post:
            _add_detail(post)
        for p_ in parens:
            _add_detail(p_)
        if tail:
            _add_detail(tail)
        return cost, "; ".join(detail_bits)
    for p_ in parens:
        _add_detail(p_)
    if tail:
        _add_detail(tail)
    if len(money) >= 2:
        figures = " + ".join(m.group(0).replace(" ", "") for m in money)
        labeled = re.sub(r"\s+", " ", head)
        # Prefer the short figure string on the right; keep labels as detail.
        leftover = labeled
        for m in reversed(list(money)):
            leftover = leftover[:m.start()] + leftover[m.end():]
        leftover = re.sub(r"\s*(?:\+|/)\s*", "; ", leftover)
        leftover = re.sub(r"\s+", " ", leftover).strip(" ;")
        if leftover:
            detail_bits.insert(0, leftover)
        return figures, "; ".join(detail_bits)
    return re.sub(r"\s+", " ", text), "; ".join(detail_bits)


def _match_hire_entry(entry: dict, items: list[Item]) -> Item | None:
    slugs = set(entry.get("slugs") or [])
    if entry.get("slug"):
        slugs.add(entry["slug"])
    if slugs:
        for it in items:
            if it.slug and it.slug in slugs:
                return it
    needle = _norm_hire_title(entry.get("title") or "")
    if not needle or len(needle) < 8:
        return None
    hits = []
    for it in items:
        got = _norm_hire_title(it.title)
        if not got:
            continue
        if needle == got or needle in got or got in needle:
            hits.append(it)
    return hits[0] if len(hits) == 1 else None


def attach_hire_out(items: list[Item], entries: list[dict] | None) -> list[HireOutItem]:
    """Move hire-out rows out of the main list, except today/overdue (chip only)."""
    if not entries:
        return []
    hired: list[HireOutItem] = []
    used: set[int] = set()
    for entry in entries:
        matched = _match_hire_entry(entry, items)
        if matched is not None and id(matched) in used:
            matched = None
        if matched is not None and matched.kind in {"today", "overdue"} and matched.ready:
            matched.hire_out = True
            used.add(id(matched))
            continue
        if matched is not None:
            matched.skip = True
            used.add(id(matched))
        title = (matched.title if matched else entry["title"]).rstrip(".")
        score = entry.get("score")
        conf = None
        unscored = score is None
        if matched is not None:
            if matched.score is not None:
                score = matched.score
                unscored = matched.unscored
            conf = matched.conf
        hired.append(HireOutItem(
            title=title,
            cost=entry.get("cost") or "",
            detail=entry.get("detail") or "",
            note=entry.get("note") or "",
            score=score,
            conf=conf,
            slug=entry.get("slug") or (matched.slug if matched else None),
            unscored=unscored,
            day_tag=matched.day_tag if matched is not None else None,
            target_day=matched.target_day if matched is not None else None,
        ))
    return hired


def item_family(section: str, subsection: str | None, title: str) -> str:
    blob = f"{section} {subsection or ''} {title}".lower()
    for rule in _lr.get_rules().get("family_rules") or []:
        needles = rule.get("match_any") or []
        if any(k.lower() in blob for k in needles):
            return rule.get("family") or "other"
    return "other"


def strip_markup(text: str) -> str:
    text = HIDE_UNTIL.sub("", text or "")
    text = PRIORITY_PREFIX.sub("", text)
    text = MD_LINK.sub(lambda m: " ", text)
    text = BARE_URL.sub("", text)
    text = BOLD.sub(r"\1", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip(" ;.")


def aim_dates(text: str, today: date) -> list[date]:
    out = []
    year = today.year
    for m in AIM_DATE.finditer(text):
        y = int(m.group(3)) if m.group(3) else year
        out.append(date(y, int(m.group(1)), int(m.group(2))))
    return out


def has_event_today(text: str, today: date) -> bool:
    for m in ISO_DATE.finditer(text):
        if date(int(m.group(1)), int(m.group(2)), int(m.group(3))) == today:
            return True
    # Tue 2026-11-10 or 11/10 with year context
    if re.search(rf"\b{today.month}/{today.day}\b", text) and str(today.year) in text:
        return True
    if f"{today.isoformat()}" in text:
        return True
    return False


WEEKEND_GRAY = Color(0.62, 0.64, 0.68)


def weekday_only(title: str) -> bool:
    """2026-11-14: tasks that can't be done Sat/Sun print gray on weekend sheets."""
    return bool(_WEEKDAY_ONLY.search(title or ""))


@dataclass
class Item:
    title: str
    kind: str = "open"          # today, overdue, week, also, waiting, hold
    badge: str | None = None    # OVERDUE or TODAY only
    due_label: str | None = None
    skip: bool = False
    rank: int = 50
    score: float | None = None
    conf: str | None = None
    ready: bool = True
    held_reason: str | None = None
    family: str = "other"       # from local family_rules; default "other"
    due_date: date | None = None
    unscored: bool = False
    readme_rank: int = 999
    slug: str | None = None
    hire_out: bool = False
    day_tag: str | None = None       # target day from the Placement Engine ("Today", "Fri")
    target_day: date | None = None
    todo_priority: str | None = None  # to-do high / medium / low (title or API)
    suggested_time: str | None = None


# One-line, verb-first rewrites come from overlay (title_rules).
# Phones/dates/gates stay in the local file; the fallback is first-clause, ~8 words.

def _promoted_kind(low: str) -> str | None:
    """Optional kind bump (e.g. 'week') when no due-date rule already fired."""
    for rule in _lr.get_rules().get("kind_promotions") or []:
        if _lr.rule_matches(rule, low):
            return rule.get("kind")
    return None


def _short_line(raw: dict, today: date) -> Item | None:
    task = strip_markup(raw["task"])
    low = task.lower()
    due = raw["due"]
    due_date = raw["due_date"]
    subj = email_subject(raw["task"], raw.get("source") or "")
    horizon = today + timedelta(days=7)

    title = None
    kind = "also"
    waiting = False
    rank = 50

    for rule in _lr.get_rules().get("title_rules") or []:
        if _lr.rule_matches(rule, low, task):
            title = rule.get("title")
            if rule.get("waiting"):
                waiting = True
            if rule.get("kind"):
                kind = rule["kind"]
            break
    if title is None:
        # Fallback: first clause, about 8 words
        clause = re.split(r"[.;]", task)[0]
        words = clause.split()
        title = " ".join(words[:8])
        if len(words) > 8:
            title = title.rstrip(",") + "…"

    # Classify
    on_hold = "on hold" in due.lower() or "no action now" in due.lower() or kind == "hold"
    aims = aim_dates(raw["task"], today)
    week_aim = next((d for d in aims if today < d <= horizon), None)
    event_today = has_event_today(raw["task"], today)

    badge = None
    due_label = None
    if waiting:
        kind = "waiting"
    elif on_hold:
        kind = "hold"
    elif due_date and due_date < today:
        kind, badge = "overdue", "OVERDUE"
    elif due_date and due_date == today:
        kind, badge = "today", "TODAY"
    elif event_today:
        kind, badge = "today", "TODAY"
    elif due_date and today < due_date <= horizon:
        kind, badge = "week", None
        due_label = due_date.strftime("%a %-m/%-d")
    elif week_aim:
        kind, badge = "week", None
        due_label = f"aim {week_aim.strftime('%a %-m/%-d')}"
    elif "asap" in due.lower() and event_today:
        kind, badge = "today", "TODAY"
    elif _promoted_kind(low) == "week":
        kind = "week"
    elif due_date and due_date > horizon:
        kind = "also"
        due_label = due_date.strftime("%-m/%-d/%y")
    else:
        kind = kind if kind in {"hold", "waiting"} else "also"

    ranks = _lr.get_rules().get("ranks") or {}
    rank = ranks.get(title, 50)

    return Item(
        title=safe(title), kind=kind, badge=badge, due_label=due_label,
        skip=False, rank=rank, due_date=due_date,
        score=raw.get("score"), slug=raw.get("slug"),
        family=item_family(raw.get("section") or "", raw.get("subsection"), safe(title)),
        todo_priority=todo_priority_label(raw.get("task") or "", raw.get("todo_priority")),
    )


# ---------------------------------------------------------------------------
# Layout
# ---------------------------------------------------------------------------

def wrap(c: canvas.Canvas, text: str, font: str, size: float, max_w: float) -> list[str]:
    text = safe(text)
    words = text.split()
    lines, cur = [], ""
    for w in words:
        trial = w if not cur else f"{cur} {w}"
        if c.stringWidth(trial, font, size) <= max_w:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines or [""]


class Doc:
    def __init__(self, path: str, brief_date: date, sunday: bool = False,
                 weather_style: str = "A", identity=None):
        self.c = canvas.Canvas(path, pagesize=letter)
        ident = identity if identity is not None else _lr.identity()
        name = ident.get("name") or ""
        self._ident_name = name
        self._ident_place = ident.get("place") or ""
        self.sunday = sunday
        self.sunday_counts: tuple[int, int] | None = None  # (shown, hidden)
        self.day_plan: dict = {}  # date -> [to-do titles placed on that day by the Placement Engine]
        self.weather_level: str | None = None
        self.weather_style = normalize_weather_style(weather_style)
        self.weather_block_h: float | None = None  # drawn height of weather section (pts)
        kind = "Morning Brief"
        suffix = f" - {name}" if name else ""
        self.c.setTitle(f"{kind} - {brief_date.strftime('%A, %B %-d, %Y')}{suffix}")
        if name:
            self.c.setAuthor(name)
        self.y = PAGE_H - MT
        self.page = 1
        self.total_pages = 1
        self.brief_date = brief_date
        self.max_pages = 2

    def checkbox(self, x, y, size=8.4):
        self.c.setStrokeColor(INK)
        self.c.setFillColor(white)
        self.c.setLineWidth(1.05)
        self.c.rect(x, y - 1.0, size, size, stroke=1, fill=1)

    def footer(self):
        self.c.setFillColor(MUTED)
        self.c.setFont("Atkinson", 8)
        label = self.brief_date.strftime("%a %b %-d, %Y")
        self.c.drawCentredString(
            PAGE_W / 2, 0.20 * inch,
            f"Page {self.page} of {self.total_pages}   ·   Duplex long-edge   ·   {label}"
            + (f"   ·   {self._ident_place}" if getattr(self, "_ident_place", "") else "")
            + getattr(self, "footer_extra", ""),
        )

    def new_page(self):
        self.footer()
        self.c.showPage()
        self.page += 1
        self.y = PAGE_H - MT
        self.c.setFillColor(ACCENT)
        self.c.rect(0, PAGE_H - 5, PAGE_W, 5, stroke=0, fill=1)
        self.c.setFillColor(INK)
        self.c.setFont("CrimsonBold", 16)
        self.c.drawString(ML, self.y, "Morning Brief  ·  continued")
        self.c.setFillColor(MUTED)
        self.c.setFont("Atkinson", 9)
        self.c.drawRightString(PAGE_W - MR, self.y + 2, self.brief_date.strftime("%A, %B %-d, %Y"))
        self.y -= 10
        self.c.setStrokeColor(RULE)
        self.c.setLineWidth(0.9)
        self.c.line(ML, self.y, PAGE_W - MR, self.y)
        self.y -= 11

    def need(self, h: float) -> bool:
        if self.y - h < FOOTER_TOP:
            if self.page >= self.max_pages:
                return False
            self.new_page()
        return True

    def header(self, weather: dict, calendar: dict | None = None,
               items: list | None = None, reserve: float = 0):
        """Masthead + weather (one 7-day row; today slightly larger).

        Default style is A (7 day boxes with icons + short schedule) with
        adaptive one-page fit: A is the roomiest ("full") level; tighter levels
        shrink the row if many to-dos. B and C are fixed alternatives; classic
        is the old tall adaptive cards.
        """
        self._draw_masthead()
        items = items or []
        list_h = self.estimate_list_height(items) if items else 0.0
        avail = self.y - FOOTER_TOP - reserve - list_h - 4
        style = normalize_weather_style(getattr(self, "weather_style", "A"))
        y_before = self.y
        if style in ("B", "C"):
            # Fixed alternatives: do not grow or shrink. Alerts live in the block
            # as chips, so treat extras like the "full" level (no 7-day alert line).
            level = "full"
            det_h, compact_h, _cards_h = weather_style_size(style)
            extras = self._weather_extras_h(weather, calendar, level)
            self.weather_level = style
            self._draw_weather(weather, calendar, level, det_h, compact_h, style=style)
            self._draw_weather_extras(weather, calendar, level)
        else:
            classic = style == "classic"
            level, det_h, compact_h, cards_h = weather_block_size(max(0, avail), classic=classic)
            extras = self._weather_extras_h(weather, calendar, level)
            if cards_h + extras > avail:
                level, det_h, compact_h, cards_h = weather_block_size(max(0, avail - extras), classic=classic)
                extras = self._weather_extras_h(weather, calendar, level)
            cap = (WX_CLASSIC_DETAILED_MAX if classic else WX_DETAILED_MAX)[level]
            leftover = max(0.0, avail - cards_h - extras)
            if leftover and WX_COMPACT_ROW[level] >= 0:
                det_h = min(float(cap), det_h + leftover)
            self.weather_level = level
            # A (including tight/compact shrink) is the 7-day row; classic stays old.
            draw_style = "default" if classic else "A"
            self._draw_weather(weather, calendar, level, det_h, compact_h, style=draw_style)
            self._draw_weather_extras(weather, calendar, level)
        self.weather_block_h = y_before - self.y

    def _draw_masthead(self):
        c = self.c
        c.setFillColor(ACCENT)
        c.rect(0, PAGE_H - 5, PAGE_W, 5, stroke=0, fill=1)
        title = "Morning Brief"
        c.setFillColor(INK)
        c.setFont("CrimsonBold", 20)
        c.drawString(ML, self.y, title)
        c.setFillColor(ACCENT)
        c.setFont("CrimsonSemi", 13)
        c.drawRightString(PAGE_W - MR, self.y + 1, self.brief_date.strftime("%A, %B %-d, %Y"))
        self.y -= 14
        c.setFillColor(MUTED)
        c.setFont("Atkinson", 8.5)
        parts = [p for p in (getattr(self, "_ident_name", ""), getattr(self, "_ident_place", "")) if p]
        if self.sunday:
            parts.append("Rest · Worship · People")
        byline = "   ·   ".join(parts)
        if byline:
            c.drawString(ML, self.y, byline)
            self.y -= 10

    def estimate_list_height(self, items: list) -> float:
        """Comfortable To-Do List height (2-col also_open packing) used to budget weather space."""
        if not items:
            return 0.0
        gap, ncols, size, line = 12, 2, ALSO_SIZE, ALSO_LINE
        col_w = (CW - gap * (ncols - 1)) / ncols
        heights = [self.item_height(it, size, line, col_w) for it in items]
        total = sum(heights)
        # Minimum cap that packs into *ncols* columns (same idea as also_open).
        lo, hi = max(heights), total + 4
        def packs(cap):
            cols, cur, h = 0, 0, 0.0
            for ht in heights:
                if cur and h + ht > cap:
                    cols += 1
                    cur, h = 1, ht
                else:
                    cur += 1
                    h += ht
            if cur:
                cols += 1
            return cols <= ncols
        if packs(hi):
            for _ in range(24):
                mid = (lo + hi) / 2
                if packs(mid):
                    hi = mid
                else:
                    lo = mid
        return 17 + hi + 4  # section band + packed columns + trailing gap

    def sunday_note_height(self) -> float:
        if not self.sunday:
            return 0.0
        body = (
            "Only faith-based or restful items are listed. Work, bills, shopping, and chores "
            "wait until Monday. You choose how many Sunday to-dos you take on — none of this "
            "has to fill the day."
        )
        lines = wrap(self.c, body, "Atkinson", 8.0, CW - 18)
        return 14 + 10 + 10.2 * len(lines) + 8

    def sunday_note(self):
        if not self.sunday:
            return
        h = self.sunday_note_height()
        if not self.need(h):
            return
        c = self.c
        box_h = h - 8
        y0 = self.y - box_h
        c.setFillColor(TODAY_BG)
        c.roundRect(ML, y0, CW, box_h, 4, stroke=0, fill=1)
        c.setFillColor(ACCENT)
        c.setFont("AtkinsonBold", 8.4)
        c.drawString(ML + 10, self.y - 12, "A holy day of rest")
        body = (
            "Only faith-based or restful items are listed. Work, bills, shopping, and chores "
            "wait until Monday. You choose how many Sunday to-dos you take on — none of this "
            "has to fill the day."
        )
        c.setFillColor(MUTED)
        c.setFont("Atkinson", 8.0)
        yy = self.y - 24
        for ln in wrap(c, body, "Atkinson", 8.0, CW - 18):
            c.drawString(ML + 10, yy, ln)
            yy -= 10.2
        self.y = y0 - 8

    def _weather_extras_h(self, weather: dict, calendar: dict | None, level: str) -> float:
        h = 0.0
        if level in ("tight", "compact"):
            h += 12
        if calendar and calendar.get("note"):
            h += 12
        if getattr(self, "calendar_note", None):
            h += 15
        return h

    def _draw_weather_extras(self, weather: dict, calendar: dict | None, level: str):
        c = self.c
        if getattr(self, "calendar_note", None):
            self.y -= 2
            c.setFillColor(ACCENT)
            c.setFont("AtkinsonBold", 8.5)
            c.drawString(ML, self.y, self.calendar_note + " — weather only this morning")
            self.y -= 11
        if level in ("tight", "compact"):
            bits = []
            if weather.get("rain"):
                rains = []
                for w in weather["rain"]:
                    dow = "Today" if w["date"] == self.brief_date else w["date"].strftime("%a %-m/%-d")
                    rains.append(f"{dow} {w['window']}, {w['pop']}%")
                bits.append("Rain: " + "; ".join(rains))
            freeze = [d for d in weather.get("week") or [] if (d.get("low") or 99) <= 32]
            if freeze:
                bits.append("Freeze: " + ", ".join(
                    d["date"].strftime("%a") + f" {d['low']}°" for d in freeze
                ))
            line = ".  ".join(bits) + "." if bits else "No rain ≥20% and no freeze in the next 7 days."
            c.setFillColor(MUTED)
            c.setFont("Atkinson", 8.0)
            for ln in wrap(c, line, "Atkinson", 8.0, CW)[:2]:
                c.drawString(ML, self.y, ln)
                self.y -= 10
        if calendar and calendar.get("note"):
            c.setFillColor(ACCENT)
            c.circle(ML + 3, self.y + 2, 2.1, stroke=0, fill=1)
            c.setFillColor(MUTED)
            c.setFont("Atkinson", 8.4)
            c.drawString(ML + 10, self.y, calendar["note"])
            self.y -= 12

    def _draw_weather(self, weather: dict, cal: dict | None, level: str,
                      det_h: float, compact_h: float, style: str = "default"):
        week = (weather.get("week") or [])[:7]
        detailed, compact = week[:DETAILED_WX_DAYS], week[DETAILED_WX_DAYS:]
        y = self.y
        if style == "A":
            self._draw_seven_day_row(weather, cal, week, y, det_h, level)
            self.y = y - det_h - 8
            return
        drawers = {"B": self._draw_style_B, "C": self._draw_style_C}
        if style in drawers:
            drawers[style](weather, cal, week[:3], y, det_h)
            if compact_h:
                self._draw_compact_row(weather, cal, week[3:], y - det_h - WX_ROW_GAP, compact_h, level)
                self.y = y - det_h - WX_ROW_GAP - compact_h - 8
            else:
                self.y = y - det_h - 6
            return
        if compact_h:
            self._draw_detailed_row(weather, cal, detailed, y, det_h, level)
            self._draw_compact_row(weather, cal, compact, y - det_h - WX_ROW_GAP, compact_h, level)
            self.y = y - det_h - WX_ROW_GAP - compact_h - 8
        else:
            self._draw_mixed_row(weather, cal, detailed, compact, y, det_h, level)
            self.y = y - det_h - 6

    def _card_bg(self, weather: dict, d: date, is_today: bool):
        rain_days = {w["date"] for w in weather.get("rain") or []}
        return TODAY_BG if is_today else (RAIN_BG if d in rain_days else Color(0.985, 0.98, 0.975))

    def _draw_detailed_row(self, weather, cal, days, y_top, height, level):
        if not days:
            return
        c = self.c
        n = len(days)
        gap = 4
        cw = (CW - gap * (n - 1)) / n
        pad = 5
        head_h = 13
        hl_size = 9.0 if level == "full" else 8.0
        body_size = 7.4 if level == "full" else 6.8
        ev_size = 7.0 if level == "full" else 6.4
        y0 = y_top - height
        for i, day in enumerate(days):
            x = ML + i * (cw + gap)
            d: date = day["date"]
            is_today = d == self.brief_date
            c.setFillColor(self._card_bg(weather, d, is_today))
            c.setStrokeColor(RULE)
            c.setLineWidth(0.6)
            c.roundRect(x, y0, cw, height, 3.5, stroke=1, fill=1)
            # header strip
            c.setFillColor(ACCENT if is_today else Color(0.32, 0.34, 0.38))
            c.roundRect(x, y_top - head_h, cw, head_h, 3.5, stroke=0, fill=1)
            c.rect(x, y_top - head_h, cw, 5, stroke=0, fill=1)
            c.setFillColor(white)
            c.setFont("AtkinsonBold", 7.4)
            label = ("TODAY" if is_today else d.strftime("%a").upper()) + f"  {d.month}/{d.day}"
            if is_today and self._ident_place:
                # keep the place on today's card when there's room (Sunday morning style)
                place = self._ident_place.upper()
                if c.stringWidth(label + "  ·  " + place, "AtkinsonBold", 7.4) < cw - 70:
                    label = label + "  ·  " + place
            c.drawString(x + pad, y_top - 9.4, label)
            hi, lo = day.get("high"), day.get("low")
            temp = f"{hi}° / {lo}°" if hi is not None and lo is not None else (f"{hi}°" if hi is not None else "")
            c.setFont("AtkinsonBold", 10 if level == "full" else 8.6)
            c.drawRightString(x + cw - pad, y_top - 9.8, temp)
            # body
            tw = cw - pad * 2
            yy = y_top - head_h - 11
            headline = _headline_wx(day)
            c.setFillColor(INK)
            c.setFont("AtkinsonBold", hl_size)
            hl_lines = wrap(c, headline, "AtkinsonBold", hl_size, tw)
            extra_room = height >= 120
            max_hl = 3 if extra_room else 2
            for ln in hl_lines[:max_hl]:
                c.drawString(x + pad, yy, ln)
                yy -= hl_size + 2.2
            if extra_room and day.get("day_detailed"):
                det = day["day_detailed"].strip()
                # Drop the first sentence if it's already the headline.
                first = det.split(".")[0].strip()
                rest = det[len(first):].lstrip(". ").strip() if first else det
                if rest:
                    c.setFillColor(MUTED)
                    c.setFont("Atkinson", body_size)
                    for ln in wrap(c, rest, "Atkinson", body_size, tw)[:2]:
                        c.drawString(x + pad, yy, ln)
                        yy -= body_size + 2.0
                    yy -= 1
            lines = []
            rain = _rain_line(weather, d)
            if rain:
                lines.append(rain)
            wind = _wind_line(day)
            if wind:
                # fold wind onto the rain line when short, else its own line
                if lines and c.stringWidth(lines[-1] + "  " + wind + ".", "Atkinson", body_size) <= tw:
                    lines[-1] = lines[-1].rstrip(".") + ".  " + wind + "."
                else:
                    lines.append(wind + ("" if wind.endswith(".") else "."))
            for note in _day_notes(weather, day, self.brief_date):
                lines.append(note)
            c.setFillColor(MUTED)
            c.setFont("Atkinson", body_size)
            for ln_src in lines:
                for ln in wrap(c, ln_src, "Atkinson", body_size, tw):
                    if yy < y0 + 22:
                        break
                    c.drawString(x + pad, yy, ln)
                    yy -= body_size + 2.0
            # events
            evs = _cal_events(cal, d)
            if evs and yy > y0 + 16:
                yy -= 2
                c.setStrokeColor(RULE)
                c.setLineWidth(0.4)
                c.line(x + 3, yy + 6, x + cw - 3, yy + 6)
                yy -= 2
                for e in evs:
                    if yy < y0 + 8:
                        break
                    time_s = e.get("time") or ""
                    title = e.get("title") or ""
                    place = e.get("place") or ""
                    cancel = e.get("canceled")
                    head = ((time_s + "  ") if time_s else "") + title
                    c.setFillColor(MUTED if cancel else INK)
                    c.setFont("AtkinsonBold" if e.get("allday") else "Atkinson", ev_size)
                    for ln in wrap(c, head, "Atkinson", ev_size, tw)[:2]:
                        c.drawString(x + pad, yy, ln)
                        if cancel:
                            w = c.stringWidth(ln, "Atkinson", ev_size)
                            c.setStrokeColor(MUTED); c.setLineWidth(0.5)
                            c.line(x + pad, yy + 2, x + pad + w, yy + 2)
                        yy -= ev_size + 2.2
                    if place and yy >= y0 + 8:
                        c.setFillColor(MUTED)
                        c.setFont("Atkinson", ev_size - 0.8)
                        pw = c.stringWidth(place, "Atkinson", ev_size - 0.8)
                        if pw < cw * 0.4:
                            c.drawRightString(x + cw - pad, yy + ev_size + 2.2, place)
                        else:
                            c.drawString(x + pad, yy, place)
                            yy -= ev_size + 1.6

    def _draw_compact_row(self, weather, cal, days, y_top, height, level):
        if not days:
            return
        c = self.c
        n = len(days)
        gap = 3
        cw = (CW - gap * (n - 1)) / n
        pad = 3.5
        y0 = y_top - height
        rain_by = {}
        for w in weather.get("rain") or []:
            rain_by.setdefault(w["date"], []).append(w)
        for i, day in enumerate(days):
            x = ML + i * (cw + gap)
            d: date = day["date"]
            is_today = d == self.brief_date
            c.setFillColor(self._card_bg(weather, d, is_today))
            c.setStrokeColor(RULE)
            c.setLineWidth(0.5)
            c.roundRect(x, y0, cw, height, 3, stroke=1, fill=1)
            c.setFillColor(ACCENT if is_today else Color(0.32, 0.34, 0.38))
            c.roundRect(x, y_top - 11, cw, 11, 3, stroke=0, fill=1)
            c.rect(x, y_top - 11, cw, 5, stroke=0, fill=1)
            c.setFillColor(white)
            c.setFont("AtkinsonBold", 6.6)
            c.drawString(x + pad, y_top - 8, d.strftime("%a") + f" {d.month}/{d.day}")
            hi, lo = day.get("high"), day.get("low")
            temp = f"{hi}/{lo}°" if hi is not None and lo is not None else (f"{hi}°" if hi is not None else "")
            c.drawRightString(x + cw - pad, y_top - 8, temp)
            tw = cw - pad * 2
            yy = y_top - 20
            c.setFillColor(MUTED)
            c.setFont("Atkinson", 5.6)
            for ln in wrap(c, _short_wx(day), "Atkinson", 5.6, tw)[:2]:
                c.drawString(x + pad, yy, ln)
                yy -= 6.4
            tags = []
            if lo is not None and lo <= 32:
                tags.append("FREEZE")
            for w in rain_by.get(d, [])[:1]:
                tags.append(f"RAIN {w['pop']}%")
            if tags and yy > y0 + 10:
                tx = x + pad
                for t in tags:
                    c.setFont("AtkinsonBold", 5.2)
                    w_ = c.stringWidth(t, "AtkinsonBold", 5.2) + 4
                    if tx + w_ > x + cw - pad:
                        break
                    col = Color(0.20, 0.38, 0.62) if t.startswith("FREEZE") else Color(0.15, 0.45, 0.55)
                    c.setFillColor(col)
                    c.roundRect(tx, yy - 1.2, w_, 6.2, 1.4, stroke=0, fill=1)
                    c.setFillColor(white)
                    c.drawString(tx + 2, yy, t)
                    tx += w_ + 2
                yy -= 8
            evs = _cal_events(cal, d)
            if evs and yy > y0 + 7:
                c.setFillColor(INK)
                c.setFont("Atkinson", 5.6)
                shown = 0
                max_ev = 2 if height >= 48 else 1
                for e in evs:
                    if shown >= max_ev or yy < y0 + 6:
                        leftover_n = len(evs) - shown
                        if leftover_n > 0 and shown >= max_ev and yy >= y0 + 6:
                            c.setFillColor(MUTED)
                            c.setFont("Atkinson", 5.2)
                            c.drawString(x + pad, yy, f"+{leftover_n} more")
                        break
                    label = ((e.get("time") + " ") if e.get("time") else "") + (e.get("title") or "")
                    ln = wrap(c, label, "Atkinson", 5.6, tw)[:1]
                    if ln:
                        c.setFillColor(MUTED if e.get("canceled") else INK)
                        c.drawString(x + pad, yy, ln[0])
                        yy -= 6.6
                        shown += 1

    def _draw_mixed_row(self, weather, cal, detailed, compact, y_top, height, level):
        """Single row: days 1–3 slightly wider/richer, days 4–7 current compact cells."""
        c = self.c
        days = list(detailed) + list(compact)
        if not days:
            return
        n_det, n_c = len(detailed), len(compact)
        gap = 3
        # Days 1–3 get a 1.4× share of the width.
        shares = [1.4] * n_det + [1.0] * n_c
        total_share = sum(shares)
        widths = [s / total_share * (CW - gap * (len(days) - 1)) for s in shares]
        y0 = y_top - height
        rain_by = {}
        for w in weather.get("rain") or []:
            rain_by.setdefault(w["date"], []).append(w)
        x = ML
        for i, day in enumerate(days):
            cw = widths[i]
            pad = 3.5
            d: date = day["date"]
            is_today = d == self.brief_date
            rich = i < n_det
            c.setFillColor(self._card_bg(weather, d, is_today))
            c.setStrokeColor(RULE)
            c.setLineWidth(0.5)
            c.roundRect(x, y0, cw, height, 3, stroke=1, fill=1)
            if is_today:
                c.setFillColor(ACCENT)
                c.rect(x, y0, 2.4, height, stroke=0, fill=1)
            c.setFillColor(ACCENT if is_today else INK)
            c.setFont("AtkinsonBold", 6.8 if rich else 6.4)
            name = "Today" if is_today else d.strftime("%a %-d")
            c.drawCentredString(x + cw / 2, y0 + height - 11, name)
            hi, lo = day.get("high"), day.get("low")
            temp = f"{hi}° / {lo}°" if hi is not None and lo is not None else (f"{hi}°" if hi is not None else "—")
            c.setFillColor(INK)
            c.setFont("AtkinsonBold", 8.2 if rich else 7.4)
            c.drawCentredString(x + cw / 2, y0 + height - 22, temp)
            wx = _short_wx(day)
            if rich:
                rain = _rain_line(weather, d)
                if rain:
                    wx = wx + " · " + rain.replace("Rain: ", "")
            c.setFillColor(MUTED)
            c.setFont("Atkinson", 5.6 if rich else 5.2)
            parts = wrap(c, wx, "Atkinson", 5.6 if rich else 5.2, cw - 6)
            nlines = 3 if rich and height >= 60 else 2
            yy = y0 + height - 32
            for ln in parts[:nlines]:
                c.drawCentredString(x + cw / 2, yy, ln)
                yy -= 6.4
            # one freeze/rain tag on rich cells if space
            if rich and lo is not None and lo <= 32 and yy > y0 + 4:
                c.setFillColor(Color(0.20, 0.38, 0.62))
                c.setFont("AtkinsonBold", 5.2)
                c.drawCentredString(x + cw / 2, y0 + 5, "FREEZE")
            x += cw + gap


    def _day_chips(self, weather: dict, day: dict) -> list[tuple[str, object]]:
        """Small labels: FREEZE, RAIN, advisories. Used by styles A/B/C."""
        chips: list[tuple[str, object]] = []
        d = day["date"]
        lo = day.get("low")
        if lo is not None and lo <= 32:
            chips.append((f"FREEZE {lo}°", Color(0.20, 0.38, 0.62)))
        for w in weather.get("rain") or []:
            if w["date"] == d:
                chips.append((f"RAIN {w['pop']}%", Color(0.15, 0.45, 0.55)))
        for a in weather.get("alerts") or []:
            if not _alert_covers(a, d, self.brief_date):
                continue
            ev = (a.get("event") or "Alert").upper()
            ev = ev.replace(" ADVISORY", " ADV").replace(" WARNING", " WARN").replace(" WATCH", " WATCH")
            if len(ev) > 14:
                ev = ev[:13] + "…"
            label = ev
            ends = a.get("ends")
            if ends:
                label = f"{ev} { _fmt_time(ends)}"
            chips.append((label, Color(0.55, 0.28, 0.22)))
        return chips

    def _draw_chips(self, chips, x, y, max_x, size=5.4, h=7.0) -> float:
        """Draw chips left-to-right; return x after the last one."""
        c = self.c
        tx = x
        for text, col in chips:
            c.setFont("AtkinsonBold", size)
            w_ = c.stringWidth(text, "AtkinsonBold", size) + 5
            if tx + w_ > max_x:
                break
            c.setFillColor(col)
            c.roundRect(tx, y - 1.4, w_, h, 1.4, stroke=0, fill=1)
            c.setFillColor(white)
            c.drawString(tx + 2.4, y, text)
            tx += w_ + 2.5
        return tx

    def _event_one_line(self, e: dict) -> str:
        time_s = e.get("time") or ""
        title = e.get("title") or ""
        return ((time_s + "  ") if time_s else "") + title

    def _temp_label(self, day: dict, wide: bool = True) -> str:
        hi, lo = day.get("high"), day.get("low")
        if hi is not None and lo is not None:
            return f"{hi}° / {lo}°" if wide else f"{hi}/{lo}°"
        return f"{hi}°" if hi is not None else "—"

    def _combo_wx_line(self, weather: dict, day: dict) -> str:
        parts = []
        rain = _rain_line(weather, day["date"])
        if rain:
            parts.append(rain.rstrip("."))
        wind = _wind_line(day)
        if wind:
            parts.append(wind)
        return ".  ".join(parts) + ("." if parts else "")

    def _draw_seven_day_row(self, weather, cal, days, y_top, height, level="full"):
        """One row of 7 day boxes: icon + short calendar schedule; today slightly wider."""
        if not days:
            return
        c = self.c
        n = len(days)
        gap = 3.0
        ratio = WX_TODAY_WIDTH_RATIO
        # Widths: today * ratio, others equal. Today is always the first box (index 0).
        unit = (CW - gap * (n - 1)) / (ratio + (n - 1))
        widths = [unit * ratio if i == 0 else unit for i in range(n)]
        pad = 3.2
        head_h = 12.0 if height >= 84 else 11.0
        ev_size = 6.6 if height >= 92 else (6.2 if height >= 76 else 5.8)
        ev_lh = ev_size + 1.4
        wx_size = 6.4 if height >= 92 else 5.8
        y0 = y_top - height
        x = ML
        for i, day in enumerate(days):
            d: date = day["date"]
            is_today = d == self.brief_date
            cw = widths[i]
            c.saveState()
            pth = c.beginPath()
            pth.rect(x, y0, cw, height)
            c.clipPath(pth, stroke=0, fill=0)
            c.setFillColor(self._card_bg(weather, d, is_today))
            c.setStrokeColor(ACCENT if is_today else RULE)
            c.setLineWidth(1.1 if is_today else 0.6)
            c.roundRect(x, y0, cw, height, 3, fill=1, stroke=1)
            # header
            c.setFillColor(ACCENT if is_today else Color(0.93, 0.93, 0.94))
            c.rect(x, y_top - head_h, cw, head_h, stroke=0, fill=1)
            label = "TODAY" if is_today else d.strftime("%a")
            date_s = d.strftime("%-m/%-d")
            c.setFillColor(white if is_today else INK)
            c.setFont("AtkinsonBold", 6.6 if is_today else 6.2)
            c.drawString(x + pad, y_top - 8.6, f"{label}  {date_s}")
            c.setFont("Atkinson", 6.4 if is_today else 6.0)
            temps = self._temp_label(day, wide=False)
            c.drawRightString(x + cw - pad, y_top - 8.6, temps)
            # icon + short forecast
            icon_r = 8.4 if is_today else 7.2
            icon_cy = y_top - head_h - (icon_r + 3.0)
            _draw_wx_icon(c, x + pad + icon_r, icon_cy, icon_r, _wx_kind(day))
            short = _short_wx(day)
            wx_x = x + pad + icon_r * 2 + 3.2
            wx_w = max(8, x + cw - pad - wx_x)
            c.setFillColor(INK)
            c.setFont("Atkinson", wx_size)
            words = short.split()
            line1, rest = [], []
            acc = ""
            for w in words:
                trial = (acc + " " + w).strip()
                if c.stringWidth(trial, "Atkinson", wx_size) <= wx_w and not rest:
                    line1.append(w)
                    acc = trial
                else:
                    rest.append(w)
            if not rest:
                c.drawString(wx_x, icon_cy - 1.5, short)
            else:
                c.drawString(wx_x, icon_cy + 2.4, " ".join(line1) if line1 else _fit_text(c, short, "Atkinson", wx_size, wx_w))
                if rest and height >= 84:
                    c.drawString(wx_x, icon_cy - 5.0, _fit_text(c, " ".join(rest), "Atkinson", wx_size, wx_w))
            # rain / freeze / alert chips (same snippets as live cards)
            ev_top = icon_cy - icon_r - 3.5
            chips = self._day_chips(weather, day)
            if chips and height >= 70:
                self._draw_chips(chips[:2], x + pad, ev_top + 1.0, x + cw - pad, size=5.4, h=7.0)
                ev_top -= 10.0
            # short calendar schedule (existing event snippets, not a new timeline)
            evs = _cal_events(cal, d)
            ev_w = cw - 2 * pad
            if height >= 140:
                # Tall row (v3): every event listed, each wrapped to at most 5 lines.
                ev_fs = 6.2
                ev_lh = ev_fs + 1.5
                gap_e = 1.2
                floor_y = y0 + 3
                blocks = []
                for e in evs:
                    fnt = "AtkinsonBold" if e.get("allday") else "Atkinson"
                    lines = wrap(c, self._event_one_line(e), fnt, ev_fs, ev_w)
                    if len(lines) > 5:
                        lines = lines[:4] + [_fit_text(c, lines[4] + " …", fnt, ev_fs, ev_w)]
                    blocks.append((fnt, lines))
                avail_h = ev_top - floor_y

                def _h(bs):
                    return sum(len(b[1]) * ev_lh + gap_e for b in bs)
                n = len(blocks)
                while n > 1 and _h(blocks[:n]) + (ev_lh if n < len(blocks) else 0) > avail_h:
                    n -= 1
                ty = ev_top - ev_fs
                c.setFillColor(INK)
                for fnt, lines in blocks[:n]:
                    c.setFont(fnt, ev_fs)
                    for ln in lines:
                        c.drawString(x + pad, ty, ln)
                        ty -= ev_lh
                    ty -= gap_e
                more = len(blocks) - n
                if more > 0:
                    c.setFillColor(MUTED)
                    c.setFont("Atkinson", 5.8)
                    c.drawString(x + pad, max(ty, y0 + 2), f"+{more} more")
                # Placement Engine SUGGESTED to-dos for this day: only when the whole list fits without clutter
                # (header line + each title wrapped to <= 2 lines); else just a count line; else nothing.
                plan_titles = (getattr(self, "day_plan", {}) or {}).get(d) or []
                if plan_titles and more == 0:
                    tl = [wrap(c, "• " + t, "Atkinson", 5.9, ev_w)[:2] for t in plan_titles]
                    full_h = ev_lh + sum(len(x_) * (5.9 + 1.4) for x_ in tl) + 1.5
                    count_h = ev_lh + 1.5
                    left_h = ty - floor_y + ev_fs
                    if full_h <= left_h:
                        c.setFillColor(Color(0.12, 0.40, 0.50))
                        c.setFont("AtkinsonBold", 5.9)
                        c.drawString(x + pad, ty - 0.5, f"Suggested ({len(plan_titles)})")
                        ty -= 5.9 + 1.9
                        c.setFillColor(INK)
                        c.setFont("Atkinson", 5.9)
                        for x_ in tl:
                            for ln in x_:
                                c.drawString(x + pad, ty - 0.5, ln)
                                ty -= 5.9 + 1.4
                    elif count_h <= left_h:
                        c.setFillColor(Color(0.12, 0.40, 0.50))
                        c.setFont("AtkinsonBold", 5.9)
                        c.drawString(x + pad, ty - 0.5, f"Suggested: {len(plan_titles)}")
            else:
                room = ev_top - (y0 + 3)
                max_lines = max(1, int(room // ev_lh))
                want = 3 if (is_today and height >= 92) else (2 if height >= 76 else 1)
                shown = min(want, max_lines)
                more = max(0, len(evs) - shown)
                if more and shown > 1 and shown == max_lines:
                    shown -= 1
                    more = len(evs) - shown
                c.setFillColor(INK)
                c.setFont("Atkinson", ev_size)
                ty = ev_top - ev_size
                drawn = 0
                for e in evs[:shown]:
                    if ty < y0 + 2:
                        break
                    line = _fit_text(c, self._event_one_line(e), "Atkinson", ev_size, ev_w)
                    if line:
                        c.drawString(x + pad, ty, line)
                        drawn += 1
                    ty -= ev_lh
                more = max(0, len(evs) - drawn)
                if more and ty >= y0 + 2:
                    c.setFillColor(MUTED)
                    c.setFont("Atkinson", max(5.4, ev_size - 0.4))
                    c.drawString(x + pad, ty, f"+{more} more")
            c.restoreState()
            x += cw + gap

    def _draw_style_A(self, weather, cal, days, y_top, height):
        """Trimmed cards: headline + one rain/wind line + alert chips + one event."""
        if not days:
            return
        c = self.c
        n = len(days)
        gap = 4
        cw = (CW - gap * (n - 1)) / n
        pad = 5
        head_h = 12
        y0 = y_top - height
        for i, day in enumerate(days):
            x = ML + i * (cw + gap)
            d: date = day["date"]
            is_today = d == self.brief_date
            c.setFillColor(self._card_bg(weather, d, is_today))
            c.setStrokeColor(RULE)
            c.setLineWidth(0.6)
            c.roundRect(x, y0, cw, height, 3.5, stroke=1, fill=1)
            c.setFillColor(ACCENT if is_today else Color(0.32, 0.34, 0.38))
            c.roundRect(x, y_top - head_h, cw, head_h, 3.5, stroke=0, fill=1)
            c.rect(x, y_top - head_h, cw, 5, stroke=0, fill=1)
            c.setFillColor(white)
            c.setFont("AtkinsonBold", 7.2)
            label = "TODAY" if is_today else d.strftime("%a").upper()
            label = f"{label}  {d.month}/{d.day}"
            c.drawString(x + pad, y_top - 8.8, label)
            c.setFont("AtkinsonBold", 9)
            c.drawRightString(x + cw - pad, y_top - 9.2, self._temp_label(day, wide=True))
            tw = cw - pad * 2
            yy = y_top - head_h - 11
            headline = _headline_wx(day)
            c.setFillColor(INK)
            c.setFont("AtkinsonBold", 8.0)
            for ln in wrap(c, headline, "AtkinsonBold", 8.0, tw)[:1]:
                c.drawString(x + pad, yy, ln)
                yy -= 11
            combo = self._combo_wx_line(weather, day)
            if combo:
                c.setFillColor(MUTED)
                c.setFont("Atkinson", 6.6)
                for ln in wrap(c, combo, "Atkinson", 6.6, tw)[:1]:
                    c.drawString(x + pad, yy, ln)
                    yy -= 9
            chips = self._day_chips(weather, day)
            if chips and yy > y0 + 14:
                self._draw_chips(chips, x + pad, yy, x + cw - pad, size=5.4, h=7.2)
                yy -= 11
            evs = _cal_events(cal, d)
            if evs and yy > y0 + 6:
                c.setStrokeColor(RULE)
                c.setLineWidth(0.4)
                c.line(x + 3, yy + 6, x + cw - 3, yy + 6)
                yy -= 1
                e = evs[0]
                c.setFillColor(MUTED if e.get("canceled") else INK)
                c.setFont("Atkinson", 6.4)
                for ln in wrap(c, self._event_one_line(e), "Atkinson", 6.4, tw)[:1]:
                    c.drawString(x + pad, yy, ln)
                more = len(evs) - 1
                if more:
                    c.setFillColor(MUTED)
                    c.setFont("Atkinson", 5.4)
                    c.drawRightString(x + cw - pad, yy, f"+{more}")

    def _draw_style_B(self, weather, cal, days, y_top, height):
        """One full-width horizontal strip per day."""
        if not days:
            return
        c = self.c
        n = len(days)
        gap = 2.5
        strip_h = (height - gap * (n - 1)) / n
        for i, day in enumerate(days):
            yb = y_top - i * (strip_h + gap)
            y0 = yb - strip_h
            d: date = day["date"]
            is_today = d == self.brief_date
            c.setFillColor(self._card_bg(weather, d, is_today))
            c.setStrokeColor(RULE)
            c.setLineWidth(0.5)
            c.roundRect(ML, y0, CW, strip_h, 2.5, stroke=1, fill=1)
            if is_today:
                c.setFillColor(ACCENT)
                c.rect(ML, y0, 3.0, strip_h, stroke=0, fill=1)
            mid = y0 + strip_h / 2 - 2.2
            # Day + date
            c.setFillColor(ACCENT if is_today else INK)
            c.setFont("AtkinsonBold", 8.0)
            label = "TODAY" if is_today else d.strftime("%a").upper()
            c.drawString(ML + 10, mid + 4.6, label)
            c.setFillColor(MUTED)
            c.setFont("Atkinson", 6.4)
            c.drawString(ML + 10, mid - 5.2, f"{d.month}/{d.day}")
            # Temps
            c.setFillColor(INK)
            c.setFont("AtkinsonBold", 10)
            c.drawString(ML + 62, mid - 1.0, self._temp_label(day, wide=True))
            # Headline + rain/wind, then chips, then event on the right
            text_x = ML + 128
            evs = _cal_events(cal, d)
            ev_label = ""
            if evs:
                ev_label = self._event_one_line(evs[0])
                if len(evs) > 1:
                    ev_label += f"  +{len(evs) - 1}"
            ev_w = c.stringWidth(ev_label, "Atkinson", 6.6) if ev_label else 0
            ev_x = PAGE_W - MR - 8 - ev_w
            text_max = (ev_x - 12) if ev_label else (PAGE_W - MR - 8)
            headline = _headline_wx(day)
            c.setFillColor(INK)
            c.setFont("AtkinsonBold", 7.6)
            hl = wrap(c, headline, "AtkinsonBold", 7.6, max(80, text_max - text_x))[:1]
            if hl:
                c.drawString(text_x, mid + 4.4, hl[0])
            combo = self._combo_wx_line(weather, day)
            row2_x = text_x
            if combo:
                c.setFillColor(MUTED)
                c.setFont("Atkinson", 6.4)
                # leave room for chips after the rain/wind snippet
                snippet_w = min(c.stringWidth(combo, "Atkinson", 6.4), (text_max - text_x) * 0.55)
                for ln in wrap(c, combo, "Atkinson", 6.4, max(60, snippet_w))[:1]:
                    c.drawString(text_x, mid - 5.4, ln)
                    row2_x = text_x + c.stringWidth(ln, "Atkinson", 6.4) + 8
            chips = self._day_chips(weather, day)
            if chips:
                self._draw_chips(chips, row2_x, mid - 5.0, text_max, size=5.2, h=7.0)
            if ev_label:
                c.setFillColor(MUTED)
                c.setFont("Atkinson", 6.6)
                c.drawString(ev_x, mid - 1.0, ev_label)

    def _draw_style_C(self, weather, cal, days, y_top, height):
        """Minimal 3-column mini-table: day/temps, forecast, chips, one event. No card chrome."""
        if not days:
            return
        c = self.c
        n = len(days)
        gap = 0
        cw = CW / n
        y0 = y_top - height
        # Light band behind the whole table, hairline rules between columns.
        c.setFillColor(Color(0.975, 0.976, 0.978))
        c.rect(ML, y0, CW, height, stroke=0, fill=1)
        c.setStrokeColor(ACCENT)
        c.setLineWidth(1.2)
        c.line(ML, y_top, ML + CW, y_top)
        c.setStrokeColor(RULE)
        c.setLineWidth(0.5)
        c.line(ML, y0, ML + CW, y0)
        for i in range(1, n):
            c.line(ML + i * cw, y0 + 2, ML + i * cw, y_top - 2)
        for i, day in enumerate(days):
            x = ML + i * cw
            d: date = day["date"]
            is_today = d == self.brief_date
            pad = 6
            tw = cw - pad * 2
            if is_today:
                c.setFillColor(TODAY_BG)
                c.rect(x, y0, cw, height, stroke=0, fill=1)
                c.setStrokeColor(RULE)
                c.setLineWidth(0.5)
                if i:
                    c.line(x, y0 + 2, x, y_top - 2)
                if i < n - 1:
                    c.line(x + cw, y0 + 2, x + cw, y_top - 2)
            yy = y_top - 11
            c.setFillColor(ACCENT if is_today else INK)
            c.setFont("AtkinsonBold", 7.4)
            label = "TODAY" if is_today else d.strftime("%a").upper()
            c.drawString(x + pad, yy, f"{label}  {d.month}/{d.day}")
            c.setFont("AtkinsonBold", 8.4)
            c.drawRightString(x + cw - pad, yy, self._temp_label(day, wide=True))
            yy -= 12
            c.setFillColor(INK)
            c.setFont("Atkinson", 6.8)
            for ln in wrap(c, _headline_wx(day), "Atkinson", 6.8, tw)[:1]:
                c.drawString(x + pad, yy, ln)
            yy -= 11
            chips = self._day_chips(weather, day)
            # If no chips, show a short rain/wind line instead so the cell isn't empty.
            if chips:
                self._draw_chips(chips, x + pad, yy, x + cw - pad, size=5.2, h=7.0)
            else:
                combo = self._combo_wx_line(weather, day)
                c.setFillColor(MUTED)
                c.setFont("Atkinson", 6.0)
                for ln in wrap(c, combo or "—", "Atkinson", 6.0, tw)[:1]:
                    c.drawString(x + pad, yy, ln)
            yy -= 12
            evs = _cal_events(cal, d)
            if evs and yy > y0 + 5:
                c.setFillColor(MUTED)
                c.setFont("Atkinson", 6.2)
                ev = self._event_one_line(evs[0])
                if len(evs) > 1:
                    ev += f"  +{len(evs) - 1}"
                for ln in wrap(c, ev, "Atkinson", 6.2, tw)[:1]:
                    c.drawString(x + pad, yy, ln)

    def section_band(self, title: str, right: str | None = None):
        band_h = 16
        if not self.need(band_h + 6):
            return
        c = self.c
        c.setFillColor(BAND)
        c.roundRect(ML, self.y - band_h + 6, CW, band_h, 3, stroke=0, fill=1)
        c.setFillColor(ACCENT)
        c.rect(ML, self.y - band_h + 6, 3.2, band_h, stroke=0, fill=1)
        c.setFillColor(INK)
        c.setFont("CrimsonBold", 12)
        c.drawString(ML + 10, self.y - 5, title)
        label = right or getattr(self, "section_right", None)
        if label:
            c.setFillColor(MUTED)
            c.setFont("Atkinson", 8.0)
            c.drawRightString(PAGE_W - MR - 6, self.y - 4, label)
            self.section_right = None
        self.y -= band_h + 1

    def start_section(self, title: str, first_h: float = 0):
        if self.y - (17 + first_h) < FOOTER_TOP and self.page < self.max_pages:
            self.new_page()
        self.section_band(title)

    def _score_label(self, item: Item) -> str:
        return score_chip_label(item)

    def _chip_width(self, item: Item) -> float:
        if getattr(self, "sunday", False):
            return 0.0
        label = self._score_label(item)
        w = self.c.stringWidth(label, "AtkinsonBold", 6.2) + 8
        if item.hire_out:
            w += self.c.stringWidth(HIRE_CHIP, "AtkinsonBold", 6.2) + 12
        if getattr(item, "day_tag", None):
            w += self.c.stringWidth(item.day_tag, "AtkinsonBold", 6.2) + 11
        time = getattr(item, "suggested_time", None)
        if time:
            w += self.c.stringWidth(time, "AtkinsonBold", 6.2) + 11
        return w

    def _text_width(self, item: Item, size: float, col_w: float | None = None) -> float:
        box = 8.4
        left = 4
        text_x = left + box + 7
        width = col_w if col_w is not None else CW
        badge_w = self._chip_width(item) + 6
        if item.badge and not (getattr(self, "sunday", False) and item.badge == "OVERDUE"):
            badge_w += self.c.stringWidth(item.badge, "AtkinsonBold", 6.6) + 14
        if item.due_label:
            badge_w += self.c.stringWidth(item.due_label, "Atkinson", 7.2) + 8
        return width - text_x - badge_w - 6

    def item_height(self, item: Item, size: float, line: float, col_w: float | None = None) -> float:
        max_w = self._text_width(item, size, col_w)
        lines = wrap(self.c, item.title, "Atkinson", size, max_w)
        return max(line, len(lines) * line) + 1.0

    def draw_item(self, item: Item, size: float, line: float, col_x=None, col_w=None) -> bool:
        width = col_w if col_w is not None else CW
        x0 = ML if col_x is None else col_x
        h = self.item_height(item, size, line, width)
        if col_x is None and not self.need(h):
            return False
        if col_x is not None and self.y - h < FOOTER_TOP:
            return False
        c = self.c
        box = 8.4
        left = x0 + 4
        text_x = left + box + 7
        self.checkbox(left, self.y - 0.6, box)

        # chips at right of the column/page: due, then score (weekday only)
        bx = x0 + width - 2
        show_badge = item.badge and not (getattr(self, "sunday", False) and item.badge == "OVERDUE")
        if show_badge:
            c.setFont("AtkinsonBold", 6.6)
            tw = c.stringWidth(item.badge, "AtkinsonBold", 6.6)
            bw, bh = tw + 7, 9
            bx -= bw
            c.setFillColor(ACCENT)
            c.roundRect(bx, self.y - 1.2, bw, bh, 2, stroke=0, fill=1)
            c.setFillColor(white)
            c.drawString(bx + 3.5, self.y + 1.0, item.badge)
            bx -= 4
        if not getattr(self, "sunday", False):
            # score chip (right-aligned so ranks line up)
            label = self._score_label(item)
            cw = self.c.stringWidth(label, "AtkinsonBold", 6.2) + 7
            bx -= cw
            if item.unscored or item.score is None:
                c.setFillColor(Color(0.86, 0.87, 0.89))
                c.roundRect(bx, self.y - 1.0, cw, 8.6, 2, stroke=0, fill=1)
                c.setFillColor(Color(0.38, 0.40, 0.44))
            else:
                c.setFillColor(Color(0.32, 0.36, 0.42))
                c.roundRect(bx, self.y - 1.0, cw, 8.6, 2, stroke=0, fill=1)
                c.setFillColor(white)
            c.setFont("AtkinsonBold", 6.2)
            c.drawString(bx + 3.4, self.y + 1.0, label)
            bx -= 4
        if item.hire_out and not getattr(self, "sunday", False):
            hw = self.c.stringWidth(HIRE_CHIP, "AtkinsonBold", 6.2) + 7
            bx -= hw
            c.setFillColor(Color(0.90, 0.86, 0.82))
            c.roundRect(bx, self.y - 1.0, hw, 8.6, 2, stroke=0, fill=1)
            c.setFillColor(ACCENT)
            c.setFont("AtkinsonBold", 6.2)
            c.drawString(bx + 3.4, self.y + 1.0, HIRE_CHIP)
            bx -= 4
        if getattr(item, "day_tag", None) and not getattr(self, "sunday", False):
            dw = self.c.stringWidth(item.day_tag, "AtkinsonBold", 6.2) + 7
            bx -= dw
            c.setFillColor(Color(0.86, 0.93, 0.95))
            c.setStrokeColor(Color(0.12, 0.45, 0.55))
            c.setLineWidth(0.5)
            c.roundRect(bx, self.y - 1.0, dw, 8.6, 2, stroke=1, fill=1)
            c.setFillColor(Color(0.12, 0.40, 0.50))
            c.setFont("AtkinsonBold", 6.2)
            c.drawString(bx + 3.4, self.y + 1.0, item.day_tag)
            bx -= 4
        time = getattr(item, "suggested_time", None)
        if time and not getattr(self, "sunday", False):
            tw = self.c.stringWidth(time, "AtkinsonBold", 6.2) + 7
            bx -= tw
            c.setFillColor(Color(0.95, 0.91, 0.82))
            c.setStrokeColor(Color(0.55, 0.38, 0.10))
            c.setLineWidth(0.5)
            c.roundRect(bx, self.y - 1.0, tw, 8.6, 2, stroke=1, fill=1)
            c.setFillColor(Color(0.42, 0.28, 0.08))
            c.setFont("AtkinsonBold", 6.2)
            c.drawString(bx + 3.4, self.y + 1.0, time)
            bx -= 4
        if item.due_label:
            c.setFillColor(MUTED)
            c.setFont("Atkinson", 7.2)
            c.drawRightString(bx, self.y + 0.6, item.due_label)
            bx -= c.stringWidth(item.due_label, "Atkinson", 7.2) + 5

        max_w = bx - text_x - 4
        lines = wrap(c, item.title, "Atkinson", size, max_w)
        gray = item.kind == "week" and item.due_label == "Mon" and self.brief_date.weekday() >= 5
        gray = gray or (self.brief_date.weekday() >= 5 and weekday_only(item.title))
        c.setFillColor(WEEKEND_GRAY if gray else INK)
        c.setFont("Atkinson", size)
        for ln in lines:
            c.drawString(text_x, self.y, ln)
            self.y -= line
        self.y -= 0.6
        return True

    def waiting_block(self, lines: list[str]):
        if not lines:
            return
        h = 16 + 12.2 * len(lines) + 4
        if not self.need(h):
            return
        self.section_band("Waiting on")
        c = self.c
        c.setFillColor(MUTED)
        c.setFont("Atkinson", 10)
        for t in lines:
            c.drawString(ML + 12, self.y, "–  " + t)
            self.y -= 12.2
        self.y -= 3

    def calendar_block(self, cal: dict):
        """Bottom-anchored week grid: one card per day, events as time + title."""
        days = cal.get("days") or []
        if not days:
            return
        c = self.c
        n = len(days)
        gap = 4
        cw = (CW - gap * (n - 1)) / n
        pad = 4
        tw = cw - pad * 2 - 2

        def ev_lines(e):
            title = e.get("title", "")
            sub = e.get("place")
            tl = wrap(c, title, "AtkinsonBold" if e.get("allday") else "Atkinson", 7.6, tw)
            sl = wrap(c, sub, "Atkinson", 6.6, tw) if sub else []
            return tl, sl

        def card_h(d):
            h = 22
            evs = d.get("events") or []
            if not evs:
                return h + 12
            for e in evs:
                tl, sl = ev_lines(e)
                h += (9 if e.get("time") else 0) + 9.2 * len(tl) + 8 * len(sl) + 5
            return h + 2

        body_h = max(card_h(d) for d in days)
        note_h = 13 if cal.get("note") else 0
        total = 17 + note_h + body_h + 6
        top = FOOTER_TOP + 14 + total
        if self.y < top:
            if self.page >= self.max_pages:
                return
            self.new_page()
        self.y = top
        self.section_band(cal.get("title", "Calendar"))
        if cal.get("note"):
            c.setFillColor(ACCENT)
            c.circle(ML + 13, self.y + 1.8, 2.2, stroke=0, fill=1)
            c.setFillColor(MUTED)
            c.setFont("Atkinson", 8.4)
            c.drawString(ML + 22, self.y - 1, cal["note"])
            self.y -= note_h
        y_top = self.y
        y0 = y_top - body_h
        for i, d in enumerate(days):
            x = ML + i * (cw + gap)
            weekend = d.get("weekend")
            c.setFillColor(Color(0.985, 0.98, 0.975))
            c.setStrokeColor(RULE)
            c.setLineWidth(0.6)
            c.roundRect(x, y0, cw, body_h, 4, stroke=1, fill=1)
            # header strip
            c.setFillColor(MUTED if weekend else ACCENT)
            c.roundRect(x, y_top - 17, cw, 17, 4, stroke=0, fill=1)
            c.rect(x, y_top - 17, cw, 8, stroke=0, fill=1)
            c.setFillColor(white)
            c.setFont("AtkinsonBold", 8.2)
            c.drawString(x + pad + 1, y_top - 11.8, d.get("dow", ""))
            c.setFont("Atkinson", 8.2)
            c.drawRightString(x + cw - pad - 1, y_top - 11.8, d.get("date", ""))
            yy = y_top - 28
            evs = d.get("events") or []
            if not evs:
                c.setFillColor(RULE)
                c.setFont("Atkinson", 8)
                c.drawCentredString(x + cw / 2, yy - 2, "open")
                continue
            for e in evs:
                tl, sl = ev_lines(e)
                cancel = e.get("canceled")
                if e.get("time"):
                    c.setFillColor(MUTED if cancel else ACCENT)
                    c.setFont("AtkinsonBold", 6.8)
                    c.drawString(x + pad + 1, yy, e["time"])
                    yy -= 9
                c.setFillColor(MUTED if cancel else INK)
                font = "AtkinsonBold" if e.get("allday") else "Atkinson"
                for ln in tl:
                    c.setFont(font, 7.6)
                    c.drawString(x + pad + 1, yy, ln)
                    if cancel:
                        w = c.stringWidth(ln, font, 7.6)
                        c.setStrokeColor(MUTED)
                        c.setLineWidth(0.6)
                        c.line(x + pad + 1, yy + 2.6, x + pad + 1 + w, yy + 2.6)
                    yy -= 9.2
                for ln in sl:
                    c.setFillColor(MUTED)
                    c.setFont("Atkinson", 6.6)
                    c.drawString(x + pad + 1, yy, ln)
                    yy -= 8
                yy -= 5
        self.y = y0 - 6

    def also_open(self, groups: list[tuple[str, list[Item]]], title: str = "Also open", show_group_headers: bool = True, reserve: float = 0):
        """2026-11-18: squeeze Also open onto page 1 when close (smaller text, up to 3 flowing columns)."""
        if not groups:
            return
        gap = 12
        room = self.y - 17 - FOOTER_TOP - 4 - reserve
        configs = [(2, ALSO_SIZE, ALSO_LINE), (2, 8, 10.4), (3, 8, 10.4), (3, 7.5, 9.6), (3, 7.2, 9.2), (3, 6.8, 8.6)]
        n_items = sum(len(g[1]) for g in groups)
        if n_items <= 4:
            configs = [(1, 9.5, 13.0), (1, ALSO_SIZE, ALSO_LINE)] + configs

        def entries(col_w, size, line):
            out = []
            for name, items in groups:
                if show_group_headers:
                    out.append(("h", name, 10.0))
                for it in items:
                    out.append(("i", it, self.item_height(it, size, line, col_w)))
            return out

        def pack(ents, ncols, cap):
            cols, cur, h = [], [], 0.0
            for e in ents:
                if h + e[2] > cap and cur:
                    if cur[-1][0] == "h":  # no orphan header at column bottom
                        hdr = cur.pop()
                        cols.append(cur); cur, h = [hdr], hdr[2]
                    else:
                        cols.append(cur); cur, h = [], 0.0
                    if e[0] == "i" and (not cur):  # continued group: repeat nothing, just flow
                        pass
                cur.append(e); h += e[2]
            if cur:
                cols.append(cur)
            if len(cols) > ncols or any(sum(x[2] for x in c) > cap for c in cols):
                return None
            return cols

        chosen = None
        if self.page == 1:
            for ncols, size, line in configs:
                col_w = (CW - gap * (ncols - 1)) / ncols
                ents = entries(col_w, size, line)
                if pack(ents, ncols, room) is None:
                    continue
                lo, hi = max(e[2] for e in ents), room
                for _ in range(30):
                    mid_ = (lo + hi) / 2
                    if pack(ents, ncols, mid_) is None:
                        lo = mid_
                    else:
                        hi = mid_
                chosen = (ncols, size, line, col_w, pack(ents, ncols, hi), hi)
                break
        if chosen is None:
            if self.page < self.max_pages:
                self.new_page()
            room = self.y - 17 - FOOTER_TOP - 4 - reserve
            ncols, size, line = 2, ALSO_SIZE, ALSO_LINE
            col_w = (CW - gap) / 2
            ents = entries(col_w, size, line)
            cols = pack(ents, ncols, room) or pack(ents, 3, room) or [ents]
            ncols = max(ncols, len(cols))
            col_w = (CW - gap * (ncols - 1)) / ncols
            chosen = (ncols, size, line, col_w, cols, room)
        ncols, size, line, col_w, cols, used = chosen
        # Drop unused columns so a short list (e.g. one Sunday to-do) uses full width.
        used_cols = [col for col in (cols or []) if col]
        if used_cols and len(used_cols) < ncols:
            ncols = len(used_cols)
            col_w = (CW - gap * (ncols - 1)) / ncols
            cols = used_cols
        self.section_band(title)
        y0 = self.y
        lows = []
        for k, colents in enumerate(cols):
            x = ML + k * (col_w + gap)
            self.y = y0
            for kind, obj, _h in colents:
                if kind == "h":
                    self.c.setFillColor(ACCENT)
                    self.c.setFont("AtkinsonBold", 7.6)
                    self.c.drawString(x + 2, self.y, obj.upper())
                    self.y -= 10
                else:
                    self.draw_item(obj, size, line, x, col_w)
            lows.append(self.y)
        # Rules stop at the bottom of this section, not in reserved space below.
        rule_bot = min(lows) + 2
        self.c.setStrokeColor(RULE)
        self.c.setLineWidth(0.6)
        for k in range(1, ncols):
            mx = ML + k * (col_w + gap) - gap / 2
            self.c.line(mx, y0 + 2, mx, rule_bot)
        self.y = min(lows) - 4

    def _hire_item_score(self, item: HireOutItem) -> str:
        if item.unscored or item.score is None:
            return "unscored"
        # New scoring system: Combiner priority 0-100, final number only (no confidence / breakdown).
        return f"{item.score:.0f}"

    def _hire_item_height(self, item: HireOutItem) -> float:
        # Conservative width: cost + score chips on the right, checkbox on the left.
        cost_w = self.c.stringWidth(item.cost, "AtkinsonBold", HIRE_COST_SIZE) + 8 if item.cost else 0
        score_w = self.c.stringWidth(self._hire_item_score(item), "AtkinsonBold", 6.2) + 16
        if item.day_tag:
            score_w += self.c.stringWidth(item.day_tag, "AtkinsonBold", 6.2) + 11
        max_w = CW - 4 - 8.4 - 7 - cost_w - score_w - 6
        lines = wrap(self.c, item.title, "Atkinson", HIRE_TITLE_SIZE, max(40, max_w))
        h = max(HIRE_LINE, len(lines) * HIRE_LINE)
        extra = " · ".join(p for p in (item.note, item.detail) if p)
        if extra:
            dlines = wrap(self.c, extra, "Atkinson", HIRE_DETAIL_SIZE, CW - 23)
            h += len(dlines) * HIRE_DETAIL_LINE
        return h + 1.0

    def hire_out_height(self, items: list[HireOutItem]) -> float:
        if not items:
            return 0.0
        return 17 + 1 + sum(self._hire_item_height(it) for it in items) + 4

    def held_height(self, items: list[Item]) -> float:
        if not items:
            return 0.0
        text = "Held: " + " · ".join(it.title.rstrip(".") for it in items)
        lines = wrap(self.c, text, "Atkinson", 7.4, CW)
        return 9 * len(lines) + 4 + 3

    def hire_out_block(self, items: list[HireOutItem]):
        """Compact Hired-Out section: title, right-aligned cost, score, optional note."""
        if not items:
            return
        first_h = self._hire_item_height(items[0]) if items else 0
        self.start_section("Hired-Out To-Dos", first_h)
        for it in items:
            self._draw_hire_item(it)

    def _draw_hire_item(self, item: HireOutItem) -> bool:
        h = self._hire_item_height(item)
        if not self.need(h):
            return False
        c = self.c
        box = 8.4
        left = ML + 4
        text_x = left + box + 7
        self.checkbox(left, self.y - 0.6, box)

        bx = ML + CW - 2
        label = self._hire_item_score(item)
        cw = c.stringWidth(label, "AtkinsonBold", 6.2) + 7
        bx -= cw
        if item.unscored or item.score is None:
            c.setFillColor(Color(0.86, 0.87, 0.89))
            c.roundRect(bx, self.y - 1.0, cw, 8.6, 2, stroke=0, fill=1)
            c.setFillColor(Color(0.38, 0.40, 0.44))
        else:
            c.setFillColor(Color(0.32, 0.36, 0.42))
            c.roundRect(bx, self.y - 1.0, cw, 8.6, 2, stroke=0, fill=1)
            c.setFillColor(white)
        c.setFont("AtkinsonBold", 6.2)
        c.drawString(bx + 3.4, self.y + 1.0, label)
        bx -= 4
        if item.day_tag:
            dw = c.stringWidth(item.day_tag, "AtkinsonBold", 6.2) + 7
            bx -= dw
            c.setFillColor(Color(0.86, 0.93, 0.95))
            c.setStrokeColor(Color(0.12, 0.45, 0.55))
            c.setLineWidth(0.5)
            c.roundRect(bx, self.y - 1.0, dw, 8.6, 2, stroke=1, fill=1)
            c.setFillColor(Color(0.12, 0.40, 0.50))
            c.setFont("AtkinsonBold", 6.2)
            c.drawString(bx + 3.4, self.y + 1.0, item.day_tag)
            bx -= 4
        bx -= 2
        if item.cost:
            c.setFillColor(INK)
            c.setFont("AtkinsonBold", HIRE_COST_SIZE)
            c.drawRightString(bx, self.y + 0.2, item.cost)
            bx -= c.stringWidth(item.cost, "AtkinsonBold", HIRE_COST_SIZE) + 6

        max_w = bx - text_x - 4
        lines = wrap(c, item.title, "Atkinson", HIRE_TITLE_SIZE, max(40, max_w))
        c.setFillColor(INK)
        c.setFont("Atkinson", HIRE_TITLE_SIZE)
        for ln in lines:
            c.drawString(text_x, self.y, ln)
            self.y -= HIRE_LINE
        extra = " · ".join(p for p in (item.note, item.detail) if p)
        if extra:
            dlines = wrap(c, extra, "Atkinson", HIRE_DETAIL_SIZE, CW - 23)
            c.setFillColor(MUTED)
            c.setFont("Atkinson", HIRE_DETAIL_SIZE)
            for ln in dlines:
                c.drawString(text_x, self.y + 2.2, ln)
                self.y -= HIRE_DETAIL_LINE
        self.y -= 0.6
        return True

    def held_line(self, items: list[Item]):
        """One compact gray line for not-ready / blocked items (no checkboxes)."""
        if not items:
            return
        labels = []
        for it in items:
            labels.append(it.title.rstrip("."))
        text = "Held: " + " · ".join(labels)
        lines = wrap(self.c, text, "Atkinson", 7.4, CW)
        h = 9 * len(lines) + 4
        if not self.need(h):
            return
        self.c.setFillColor(WEEKEND_GRAY)
        self.c.setFont("Atkinson", 7.4)
        for ln in lines:
            self.c.drawString(ML, self.y, ln)
            self.y -= 9
        self.y -= 3

    def todo_columns(self, items: list[Item]):
        """Ranked to-do list; reuses Also-open 2→3 column shrink to stay on one page."""
        if not items:
            return
        self.also_open([("To do", items)])


def apply_scores(it: Item, raw: dict, scores: dict[str, dict]) -> Item:
    slug = raw.get("slug") or it.slug
    meta = scores.get(slug or "")
    if meta:
        it.score = meta["ratio"]
        it.conf = meta["conf"]
        it.ready = meta["ready"]
        it.held_reason = meta.get("reason") or None
        it.readme_rank = meta["rank"]
        it.unscored = False
        it.slug = slug
    elif raw.get("score") is not None:
        it.score = raw["score"]
        it.conf = it.conf
        it.slug = slug
        it.unscored = False
        # No README row: infer not-ready from hold/blocked language
        blob = f"{raw.get('task','')} {raw.get('due','')}".lower()
        if it.kind == "hold" or "on hold" in blob or "blocked" in blob:
            it.ready = False
            it.held_reason = "blocked or on hold"
        else:
            it.ready = True
    else:
        it.score = None
        it.unscored = True
        it.ready = it.kind != "hold"
        blob = f"{raw.get('task','')} {raw.get('due','')}".lower()
        if it.kind == "hold" or "on hold" in blob or "blocked" in blob:
            it.ready = False
            it.held_reason = "blocked or on hold"
    if not it.ready:
        # Never appear as today/overdue
        it.badge = None
        if it.kind in {"today", "overdue"}:
            it.kind = "hold"
    it.family = item_family(raw.get("section") or "", raw.get("subsection"), it.title)
    return it


def rank_items(items: list[Item], weekend: bool = False) -> dict:
    """Score-desc ranked ready list; not-ready items go to Held only."""
    ready, held = [], []
    for it in items:
        if it.skip:
            continue
        # Weekend rule: weekday-only today/overdue leave that slot → This week (gray, "Mon").
        if weekend and it.ready and it.kind in {"today", "overdue"} and weekday_only(it.title):
            it.kind, it.badge, it.due_label = "week", None, "Mon"
        if not it.ready:
            held.append(it)
        else:
            ready.append(it)

    scored = [it for it in ready if not it.unscored and it.score is not None]
    unscored = [it for it in ready if it.unscored or it.score is None]

    def sort_key(it: Item):
        due_pri = 0 if it.kind in {"today", "overdue"} else 1
        due_d = it.due_date or date.max
        score = -(it.score if it.score is not None else -1.0)
        return (score, due_pri, due_d, it.readme_rank, it.title)

    def unscored_sort_key(it: Item):
        due_pri = 0 if it.kind in {"today", "overdue"} else 1
        due_d = it.due_date or date.max
        return (_todo_priority_rank(it.todo_priority), due_pri, due_d, it.title)

    def family_sort(seq: list[Item], key_fn) -> list[Item]:
        cfg = _lr.get_rules().get("family_sort") or {}
        first = cfg.get("first")
        last = cfg.get("last")
        collapse = cfg.get("collapse_last_unless_first", False)
        if not first and not last:
            return sorted(seq, key=key_fn)
        first_items = [i for i in seq if first and i.family == first]
        last_items = [i for i in seq if last and i.family == last]
        mid = [i for i in seq if i.family != first and i.family != last]
        if first and first_items:
            return sorted(first_items, key=key_fn) + sorted(mid, key=key_fn) + sorted(last_items, key=key_fn)
        if collapse:
            return sorted(mid + last_items, key=key_fn)
        return sorted(mid, key=key_fn) + sorted(last_items, key=key_fn)

    # Held stays compact and stable: higher score first, then title
    held_sorted = sorted(held, key=lambda it: (-(it.score or 0), it.title))
    ranked = family_sort(scored, sort_key) + family_sort(unscored, unscored_sort_key)
    return {"ranked": ranked, "held": held_sorted}


def classify(items: list[Item], weekend: bool = False) -> dict:
    today, week, waiting, also, hold = [], [], [], [], []
    for it in items:
        if it.skip:
            continue
        # 2026-11-14: on Sat/Sun, weekday-only items leave today/overdue -> This week (gray, "Mon").
        if weekend and it.kind in {"today", "overdue"} and weekday_only(it.title):
            it.kind, it.badge, it.due_label = "week", None, "Mon"
        if it.kind in {"today", "overdue"}:
            today.append(it)
        elif it.kind == "week":
            week.append(it)
        elif it.kind == "waiting":
            waiting.append(it)
        elif it.kind == "hold":
            hold.append(it)
        else:
            also.append(it)
    # overdue first, then today
    today.sort(key=lambda it: (0 if it.kind == "overdue" else 1, it.rank, it.title))
    week.sort(key=lambda it: (it.rank, it.title))
    return {"today": today, "week": week, "waiting": waiting, "also": also, "hold": hold}


# Also-open buckets by short keyword (labels and needles from overlay)
def also_bucket(title: str) -> str:
    low = title.lower()
    for bucket in _lr.get_rules().get("also_buckets") or []:
        needles = bucket.get("match_any") or []
        if any(k.lower() in low for k in needles):
            return bucket.get("label") or "Other"
    return "Other"


