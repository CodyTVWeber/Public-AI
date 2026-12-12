#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import date, datetime, timedelta
from pathlib import Path

DIR = Path(__file__).resolve().parent
os.environ.setdefault("MORNING_BRIEF_FONT_DIR", str(DIR / "fonts"))
sys.path.insert(0, str(DIR))
import draw as rc


def main(argv=None):
    args = _flags(argv)
    model = _read_model(args.model)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    pages = render_model(out, model)
    print(f"wrote {out} pages={pages}")
    return 0


def render_model(out: Path, model: dict) -> int:
    today = date.fromisoformat(model["date"])
    tz = model.get("timezone") or "UTC"
    os.environ["MORNING_BRIEF_TZ"] = tz
    rc.CT = rc._zone()
    rc.register_fonts()
    weather = hydrate_weather(model.get("weather") or {}, today)
    calendar = model.get("calendar") or {"days": model.get("days") or []}
    items, hire_entries = items_from_todos(model.get("todos") or [], today)
    if not model.get("sunday"):
        items = merge_birthdays(items, calendar, today)
    rc.classify(items, weekend=today.weekday() >= 5)
    hire_items = [] if model.get("sunday") else rc.attach_hire_out(items, hire_entries)
    hire_items.sort(key=lambda it: (-(it.score or 0), it.title))
    plan = rc.rank_items(items, weekend=today.weekday() >= 5)
    shown = [it for it in plan["ranked"] if not it.skip]
    ident = model.get("identity") or {}
    d = rc.Doc(
        str(out),
        today,
        sunday=bool(model.get("sunday")),
        weather_style=model.get("weather_style") or "A",
        identity={"name": ident.get("name") or "", "place": ident.get("place") or ""},
    )
    d.calendar_note = model.get("calendar_note")
    d.footer_extra = footer_extra(model)
    d.day_plan = day_plan(items, hire_items, model.get("sunday"))
    reserve = d.hire_out_height(hire_items) + d.held_height(plan["held"])
    d.header(weather, calendar, items=shown, reserve=reserve)
    title = "Rest · Worship · People" if model.get("sunday") else "To-Do List"
    if shown:
        d.also_open([("To do", shown)], title=title, show_group_headers=False, reserve=reserve)
    elif model.get("sunday"):
        d.section_band(title)
    d.hire_out_block(hire_items)
    d.held_line(plan["held"])
    d.total_pages = d.page
    d.footer()
    d.c.save()
    return d.page


def footer_extra(model):
    label = model.get("source_label") or ""
    extra = ("   ·   To-dos: " + label) if label else ""
    if not model.get("sunday"):
        extra += "   ·   Score = priority 0–100"
    return extra


def day_plan(items, hire_items, sunday):
    if sunday:
        return {}
    plan = {}
    for it in list(items) + list(hire_items):
        day = getattr(it, "target_day", None)
        tag = getattr(it, "day_tag", None)
        if day is not None and tag and not getattr(it, "skip", False):
            plan.setdefault(day, []).append(it.title)
    return plan


def items_from_todos(todos, today):
    items, hire_entries = [], []
    ranked = sorted(todos, key=lambda t: -(score_of(t) if score_of(t) is not None else -1))
    for i, todo in enumerate(ranked):
        it = item_from_todo(todo, today)
        sc = score_of(todo)
        slug = f"t-{todo.get('id') or i}.md"
        it.slug = slug
        scores = {}
        if sc is not None:
            scores[slug] = {
                "rank": i + 1,
                "name": it.title,
                "ratio": sc,
                "conf": "",
                "ready": it.ready,
                "reason": it.held_reason or "",
            }
            rc.apply_scores(it, {"task": it.title, "due": "", "score": sc, "slug": slug}, scores)
        elif not it.ready:
            it.badge = None
        if todo.get("sunday"):
            it.score = None
            it.unscored = False
        hire = todo.get("hire_out")
        if hire:
            hire_entries.append({
                "title": it.title,
                "cost": hire.get("cost") or "",
                "detail": hire.get("detail") or "",
                "note": hire.get("note") or "",
                "score": sc,
                "slug": slug,
                "slugs": [slug],
            })
        items.append(it)
    return items, hire_entries


def item_from_todo(todo, today):
    title = rc.safe((todo.get("text") or "").strip())
    due = parse_day(todo.get("due") or todo.get("date"))
    held = todo.get("held")
    it = rc.Item(title=title, due_date=due, family="other")
    sc = score_of(todo)
    if sc is not None:
        it.score = sc
        it.unscored = False
    else:
        it.unscored = True
    if held:
        it.ready = False
        it.held_reason = held if isinstance(held, str) else "held"
        it.badge = None
        it.kind = "hold"
    elif due and due < today:
        it.kind, it.badge = "overdue", "OVERDUE"
    elif due and due == today:
        it.kind, it.badge = "today", "TODAY"
    elif due and today < due <= today + timedelta(days=7):
        it.kind = "week"
        it.due_label = due.strftime("%a %-m/%-d")
    day = parse_day(todo.get("day"))
    tag = todo.get("day_tag")
    if day is not None:
        it.target_day = day
        it.day_tag = tag or ("Today" if day == today else day.strftime("%a"))
    elif tag:
        it.day_tag = tag
        it.target_day = today if tag == "Today" else None
    it.suggested_time = suggested_time_of(todo)
    return it


def merge_birthdays(items, calendar, today):
    seen = {it.title.casefold() for it in items}
    for ev_date, ev in iter_events(calendar, today, 7):
        it = birthday_item(ev, ev_date, today)
        if it is None or it.title.casefold() in seen:
            continue
        seen.add(it.title.casefold())
        items.append(it)
    return items


def birthday_item(ev, ev_date, today):
    if ev.get("canceled"):
        return None
    title = (ev.get("title") or "").strip()
    if not title or "birthday" not in title.casefold():
        return None
    kind = "today" if ev_date == today else "week"
    badge = None if ev.get("allday") else ("TODAY" if ev_date == today else None)
    due_label = None if ev_date == today else ev_date.strftime("%a %-m/%-d")
    return rc.Item(
        title=rc.safe(title),
        kind=kind,
        badge=badge,
        due_label=due_label,
        due_date=ev_date,
        unscored=True,
        ready=True,
        family="calendar",
        rank=40 if ev_date == today else 45,
    )


def iter_events(calendar, today, row_days):
    if not calendar:
        return []
    end = today + timedelta(days=max(row_days, 1) - 1)
    out = []
    for day in calendar.get("days") or []:
        d = parse_month_day(day.get("date") or "", today)
        if d is None or d < today or d > end:
            continue
        for ev in day.get("events") or []:
            out.append((d, ev))
    return out


def hydrate_weather(raw, today):
    week = [hydrate_day(day, today) for day in raw.get("week") or []]
    if not week:
        week = [{"date": today + timedelta(days=i), "high": None, "low": None, "day_short": "—", "name": (today + timedelta(days=i)).strftime("%a")} for i in range(7)]
    rain = [hydrate_rain(row) for row in raw.get("rain") or []]
    return {
        "source": raw.get("source") or "",
        "summary": raw.get("summary") or "",
        "week": week,
        "rain": rain,
        "alerts": [hydrate_alert(a) for a in raw.get("alerts") or []],
    }


def hydrate_day(day, today):
    slot = dict(day)
    slot["date"] = parse_day(day.get("date")) or today
    return slot


def hydrate_rain(row):
    slot = dict(row)
    slot["date"] = parse_day(row.get("date"))
    return slot


def hydrate_alert(row):
    slot = dict(row)
    for key in ("starts", "ends"):
        if isinstance(slot.get(key), str):
            slot[key] = datetime.fromisoformat(slot[key])
    return slot


def parse_day(value):
    if value is None or value == "":
        return None
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    return date.fromisoformat(str(value)[:10])


def parse_month_day(key, today):
    try:
        mo, dd = [int(x) for x in str(key).split("/")]
    except (TypeError, ValueError):
        return None
    year = today.year + (1 if (mo, dd) < (today.month, today.day) and today.month == 12 else 0)
    return date(year, mo, dd)


def score_of(todo):
    v = todo.get("score")
    if v is None or v == "":
        return None
    return round(float(v))


ANYTIME = "anytime"
TIMES = ("morning", "midday", "afternoon", "evening", ANYTIME)


def suggested_time_of(todo):
    raw = str(todo.get("suggested_time") or "").strip().lower()
    return raw if raw in TIMES else ANYTIME


def _read_model(path):
    raw = sys.stdin.read() if path == "-" or not path else Path(path).read_text()
    return json.loads(raw)


def _flags(argv):
    ap = argparse.ArgumentParser(description="Draw a styled morning-brief PDF from a JSON model.")
    ap.add_argument("--out", required=True)
    ap.add_argument("--model", default="-")
    return ap.parse_args(argv)


if __name__ == "__main__":
    raise SystemExit(main())
