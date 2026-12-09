#!/usr/bin/env python3
import json
import sys


def main(argv):
    if len(argv) != 1:
        return 2
    print(json.dumps(parse_yaml(open(argv[0], encoding="utf8").read())))
    return 0


def parse_yaml(text):
    state = {"rows": _rows(text), "index": 0}
    if not state["rows"]:
        return {}
    value = _item(state, state["rows"][0][0])
    if state["index"] != len(state["rows"]):
        _fail("yaml: leftover lines")
    return value


def _fail(message):
    print(message, file=sys.stderr)
    sys.exit(1)


def _rows(text):
    rows = []
    for raw in text.splitlines():
        cut = _cut(raw)
        if not cut.strip():
            continue
        indent = len(cut) - len(cut.lstrip(" "))
        rows.append((indent, cut.strip()))
    return rows


def _cut(raw):
    quote = ""
    for index, char in enumerate(raw):
        if quote:
            quote = "" if char == quote else quote
            continue
        if char in "\"'":
            quote = char
            continue
        if char == "#" and (index == 0 or raw[index - 1] in " \t"):
            return raw[:index].rstrip()
    return raw.rstrip()


def _item(state, indent):
    if state["index"] >= len(state["rows"]):
        return None
    level, text = state["rows"][state["index"]]
    if level < indent:
        return None
    if text.startswith("- "):
        return _fill_list(state, level)
    return _fill_map(state, level)


def _fill_map(state, indent):
    out = {}
    while state["index"] < len(state["rows"]):
        level, text = state["rows"][state["index"]]
        if level != indent or text.startswith("- "):
            break
        key, rest = _split_key(text)
        state["index"] += 1
        out[key] = _scalar(rest) if rest != "" else _child(state, indent)
    return out


def _fill_list(state, indent):
    out = []
    while state["index"] < len(state["rows"]):
        level, text = state["rows"][state["index"]]
        if level != indent or not text.startswith("- "):
            break
        rest = text[DASH_LEN:].strip()
        state["index"] += 1
        out.append(_list_item(state, {"indent": indent, "rest": rest}))
    return out


def _list_item(state, item):
    rest = item["rest"]
    if rest == "":
        return _child(state, item["indent"])
    if _looks_map(rest):
        return _dashed_map(state, item)
    return _scalar(rest)


def _looks_map(rest):
    if rest.startswith("[") or rest.startswith("{"):
        return False
    key, _val = _split_key(rest)
    return key != rest or rest.endswith(":")


def _dashed_map(state, item):
    key, val = _split_key(item["rest"])
    out = {}
    if val != "":
        out[key] = _scalar(val)
    elif item["rest"].endswith(":"):
        out[key] = _child(state, item["indent"])
    out.update(_fill_map(state, item["indent"] + INDENT))
    return out


def _child(state, parent):
    if state["index"] >= len(state["rows"]):
        return None
    level = state["rows"][state["index"]][0]
    if level <= parent:
        return None
    return _item(state, level)


def _split_key(text):
    if text.endswith(":"):
        return text[:-1].strip(), ""
    pos = text.find(": ")
    if pos < 0:
        return text, ""
    return text[:pos].strip(), text[pos + PAIR_LEN :].strip()


def _scalar(text):
    if text.startswith("[") and text.endswith("]"):
        return _flow_list(text)
    if len(text) >= PAIR_LEN and text[0] in "\"'" and text[-1] == text[0]:
        return text[1:-1]
    named = {"true": True, "True": True, "false": False, "False": False, "null": None, "None": None}
    if text in named:
        return named[text]
    return _number(text)


def _number(text):
    try:
        if "." in text:
            return float(text)
        return int(text)
    except ValueError:
        return text


def _flow_list(text):
    inner = text[1:-1].strip()
    if not inner:
        return []
    return [_scalar(part.strip()) for part in inner.split(",")]


INDENT = 2
DASH_LEN = 2
PAIR_LEN = 2

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
