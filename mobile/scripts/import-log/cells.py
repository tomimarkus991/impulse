"""Reads one table row's cells (sets, reps, weight, rest) into sets and segments.

The cells are free text written over two years, so this reads what it can and reports the rest:
anything it can't read stays in the exercise's note, and `issues` says what was left over.

Legend (docs/## Workouts.md, "Legend"):
  - weight "4/3" is left/right; "2K/4J" is kg on the hands (käed) and feet (jalad)
  - bands: a number then B ("2B"), 1 = smallest; a letter before it is the brand or colour
    (G or none = Gornation, R or P (punane) = red, B = blue); "2x" after it = wrapped twice
  - a number then R after a weight is the ring number
  - "6w", "(6)" and "6 (warmup)" are warmup sets
  - rest is in minutes, time in seconds
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

BAND_BRANDS = {"": "G", "G": "G", "R": "R", "P": "R", "B": "B"}


@dataclass(frozen=True)
class Band:
    brand: str  # G Gornation, R red, B blue, or a colour name ("green")
    size: str  # "2", "1.5"
    wraps: int = 1


@dataclass
class Segment:
    reps: int | None = None
    seconds: int | None = None
    side: str = "both"  # both | left | right
    kind: str = "full"  # full | partial | negative
    kg: float | None = None  # the number written: added load, or a total when it's bodyweight + load
    bands: list[Band] = field(default_factory=list)


@dataclass
class Set:
    segments: list[Segment]
    warmup: bool = False


@dataclass
class Load:
    kg: float | None = None
    left_kg: float | None = None
    right_kg: float | None = None
    bands: list[Band] = field(default_factory=list)
    warmup: bool = False


@dataclass
class Parsed:
    sets: list[Set]
    planned_sets: int
    target: tuple[int, int] | None = None
    rest_sec: int | None = None
    bodyweight_kg: float | None = None
    per_side: bool = False
    issues: list[str] = field(default_factory=list)


def _num(text: str) -> float:
    return float(text.replace(",", "."))


def _int(text: str) -> int:
    return round(_num(text))


NUMBER = r"\d+(?:[.,]\d+)?"
TIME_UNIT = {"s": 1, "sec": 1, "m": 60, "min": 60, "h": 3600}
TIME = re.compile(rf"^({NUMBER})\s*(sec|min|s|m|h)$", re.IGNORECASE)
BAND = re.compile(rf"^([GRBP]?)({NUMBER})B(?:(\d)x)?$")
RANGE = re.compile(r"^\(?(\d+)\s*-\s*(\d+)\)?$")


def _strip_markup(text: str) -> str:
    text = re.sub(r"<[^>]+>", "", text)
    return text.replace("**", "").replace("\xa0", " ").strip()


# ---------- reps ----------


def _rep_tokens(cell: str) -> tuple[list[str], list[str]]:
    """Splits the reps cell into one token per set; returns the tokens and any text left over."""
    leftover: list[str] = []
    text = _strip_markup(cell)
    text = re.sub(r"(?<=\d)\s*reps?\b|\breps?\b", "", text, flags=re.IGNORECASE)
    text = re.sub(r"~(?=\d)", "", text)  # "~12": about 12
    text = re.sub(r"\(\s*warm-?up\s*\)|\bwarm-?up\b", "w", text, flags=re.IGNORECASE)
    text = re.sub(r"(\d)\s+w\b", r"\1w", text)
    # "12 - 12 - 12": a dash between spaces separates sets
    text = re.sub(r"(?<=[\dw)])\s+-\s+(?=[\d(~?])", " ", text)
    # Side-by-side and drop sets stay one token
    text = re.sub(r"(\d+)\s*L\s*/\s*(\d+)\s*R(\s*min)?", lambda m: f"{m[1]}L/{m[2]}R{(m[3] or '').strip()}", text)
    text = re.sub(r"(\d+)\s*/\s*(\d+)", r"\1/\2", text)
    text = re.sub(rf"({NUMBER})\s+(sec|min|s|m|h)\b", r"\1\2", text, flags=re.IGNORECASE)
    text = re.sub(r"(\d+)\s*\+\s*(\d+)\s*(s|[GRBP]?\d+B(?:\d+x)?)\b", r"\1+\2\3", text)
    text = re.sub(r"(\d+)\s*\+\s*(\d+)\s+([GRBP]?\d+B(?:\d+x)?)\b", r"\1+\2\3", text)
    tokens = text.split()
    return tokens, leftover


def _read_rep_token(token: str) -> Set | None:
    """One set's reps, or None when the token isn't one."""
    warmup = False
    m = re.fullmatch(r"\((\d+)\)", token)
    if m:
        return Set([Segment(reps=int(m[1]))], warmup=True)
    m = re.fullmatch(r"(\d+)w", token)
    if m:
        return Set([Segment(reps=int(m[1]))], warmup=True)
    m = re.fullmatch(r"(\d+)L/(\d+)R(min)?", token, re.IGNORECASE)
    if m:
        unit = "seconds" if not m[3] else "minutes"
        if unit == "minutes":
            return Set([Segment(seconds=int(m[1]) * 60, side="left"), Segment(seconds=int(m[2]) * 60, side="right")])
        return Set([Segment(reps=int(m[1]), side="left"), Segment(reps=int(m[2]), side="right")])
    m = re.fullmatch(r"(\d+)/(\d+)", token)
    if m:
        return Set([Segment(reps=int(m[1]), side="left"), Segment(reps=int(m[2]), side="right")])
    m = re.fullmatch(r"(\d+)\+(\d+)s", token)
    if m:
        return Set([Segment(reps=int(m[1])), Segment(seconds=int(m[2]))])
    m = re.fullmatch(r"(\d+)\+(\d+)([GRBP]?\d+B(?:\d+x)?)", token)
    if m:
        return Set([Segment(reps=int(m[1])), Segment(reps=int(m[2]), bands=[_band(m[3])])])
    m = TIME.fullmatch(token)
    if m:
        return Set([Segment(seconds=round(_num(m[1]) * TIME_UNIT[m[2].lower()]))], warmup=warmup)
    if re.fullmatch(r"\d+", token):
        return Set([Segment(reps=int(token))])
    if token in ("-", "?", "MAX", "max", "Max"):
        return Set([Segment()])
    return None


def _band(token: str) -> Band:
    m = BAND.fullmatch(token)
    assert m, token
    return Band(BAND_BRANDS[m[1]], m[2].replace(",", "."), int(m[3] or 1))


def parse_reps(cell: str) -> tuple[list[Set], tuple[int, int] | None, bool, list[str]]:
    """Sets, a target range like "(3-5)", whether it's per side, and the words that weren't read."""
    text = _strip_markup(cell)
    target = None
    per_side = bool(re.search(r"per side", text, re.IGNORECASE))
    text = re.sub(r"per side", "", text, flags=re.IGNORECASE)
    # Crossed-out sets didn't happen
    text = re.sub(r"~~.*?~~", "", text)
    # A target range: "15-20", "(3-5)", "15-20 (2min)"
    m = re.search(r"\(?\b(\d+)\s*-\s*(\d+)\b\)?", text)
    if m and (m[0].startswith("(") or re.fullmatch(r"\s*\d+\s*-\s*\d+\s*(\(.*\))?\s*", text)):
        target = (int(m[1]), int(m[2]))
        text = text.replace(m[0], " ")
    tokens, _ = _rep_tokens(text)
    sets: list[Set] = []
    unread: list[str] = []
    for token in tokens:
        if re.fullmatch(r"\(.*\)", token) and not re.fullmatch(r"\(\d+\)", token):
            unread.append(token)  # "(1min)" next to a count: kept as a note
            continue
        s = _read_rep_token(token)
        if s is None:
            unread.append(token)
        else:
            sets.append(s)
    # "MAX 45 30 30" reads fine; "all exercises" and sentences don't
    if unread and not sets:
        return [], target, per_side, [text.strip()]
    return sets, target, per_side, unread


# ---------- weight ----------


def _weight_text(cell: str) -> str:
    text = _strip_markup(cell)
    text = re.sub(r"~~.*?~~", "", text)
    text = re.sub(r"\(\s*(?:warm-?up|w)\s*\)|warm-?up\b", "w", text, flags=re.IGNORECASE)
    text = re.sub(rf"({NUMBER})\s*kg\b", r"\1", text, flags=re.IGNORECASE)
    text = re.sub(rf"\(\+{NUMBER}\)", "", text)  # "91 (+12)": the added part of a total
    text = re.sub(r"\bbWB\b", "BW", text)  # a typo that appears five times
    text = re.sub(r"\b(green|red|blue|black|yellow)(?:\s+band)?\b", lambda m: m[1].lower() + "Band", text, flags=re.IGNORECASE)
    text = re.sub(r"(\S)\s+w\b", r"\1w", text)
    return text


def parse_weight(cell: str) -> tuple[list[Load], float | None, list[str]]:
    """One load per set (or one for all), the bodyweight written in the cell, and unread text."""
    text = _weight_text(cell)
    bodyweight = None

    # Only bodyweight: "BW 76", "BW(79)", "79" alone is a total and handled later
    m = re.fullmatch(rf"\s*BW\s*\(?\s*({NUMBER})\s*\)?\s*", text)
    if m and _num(m[1]) >= 50:
        return [Load()], _num(m[1]), []

    # Bodyweight noted beside a set: "BW(79)", "(75BW)", "BW(79 warmup)" -> that set is BW
    def take_bw(m: re.Match) -> str:
        nonlocal bodyweight
        bodyweight = _num(m["kg"])
        return " BW" + ("w" if m["w"] else "") + " "

    text = re.sub(rf"BW\s*\(\s*(?P<kg>{NUMBER})\s*(?P<w>w)?\s*\)", take_bw, text)
    text = re.sub(rf"\(\s*(?P<kg>{NUMBER})\s*BW(?P<w>w)?\s*\)", take_bw, text)

    loads: list[Load] = []
    unread: list[str] = []
    # Sets are separated by spaces or " - "; bands joined by "+" or "," belong to one set
    text = re.sub(r"\s*\+\s*", "+", text)
    text = re.sub(r"\s+-\s+", " ", text)
    text = re.sub(r"(\d)K\s*/\s*(\d)", r"\1K/\2", text)
    text = re.sub(r"(B(?:\d+x)?)\s*,\s*", r"\1+", text)
    for token in text.split():
        load = _read_load(token)
        if load is None:
            unread.append(token)
        else:
            loads.append(load)
    if unread and not loads:
        return [], bodyweight, [_strip_markup(cell)]
    return loads, bodyweight, unread


def _read_load(token: str) -> Load | None:
    warmup = False
    m = re.fullmatch(r"\((.+)\)", token)
    if m:
        token, warmup = m[1], True
    elif token.endswith("w") and token != "w":
        token, warmup = token[:-1], True
    if token.upper() in ("BW", "-", "0"):
        return Load(warmup=warmup)
    parts = token.split("+")
    load = Load(warmup=warmup)
    for part in parts:
        if not part:
            continue
        m = re.fullmatch(r"(green|red|blue|black|yellow)Band", part)
        if m:
            load.bands.append(Band(m[1], ""))
            continue
        if BAND.fullmatch(part):
            load.bands.append(_band(part))
            continue
        if re.fullmatch(rf"{NUMBER}R", part):
            continue  # ring number: kept in the note
        m = re.fullmatch(rf"({NUMBER})K/({NUMBER})J|({NUMBER})K|({NUMBER})J", part)
        if m:
            hands = _num(m[1] or m[3] or "0")
            feet = _num(m[2] or m[4] or "0")
            load.kg = (load.kg or 0) + hands + feet
            continue
        m = re.fullmatch(rf"({NUMBER})/({NUMBER})", part)
        if m:
            load.left_kg, load.right_kg = _num(m[1]), _num(m[2])
            continue
        if re.fullmatch(NUMBER, part):
            load.kg = (load.kg or 0) + _num(part)
            continue
        return None
    return load


# ---------- rest, sets ----------


def parse_rest(cell: str) -> int | None:
    """Rest in seconds; a bare number is minutes. Several values ("3 2") -> the first."""
    text = _strip_markup(cell)
    m = re.match(r"(\d+):(\d\d)", text)
    if m:
        return int(m[1]) * 60 + int(m[2])
    m = re.match(rf"({NUMBER})\s*(s|m|min)?\b", text)
    if not m:
        return None
    seconds = _num(m[1]) * (1 if (m[2] or "").lower() == "s" else 60)
    return round(seconds) if seconds <= 15 * 60 else None


def parse_row(sets_cell: str, reps_cell: str, weight_cell: str, rest_cell: str) -> Parsed:
    issues: list[str] = []
    sets_text = _strip_markup(sets_cell)
    planned = int(sets_text) if re.fullmatch(r"\d+", sets_text) else 0

    # The reps sometimes sit in the sets column ("8 8 8 | 2B" or "40s | 70-80% of max")
    if not planned and sets_text and _read_rep_token(sets_text.split()[0]) is not None:
        if BAND.fullmatch(_strip_markup(reps_cell)) and not _strip_markup(weight_cell):
            weight_cell, reps_cell = reps_cell, sets_text
        else:
            issues.append(f"target: {_strip_markup(reps_cell)}") if reps_cell else None
            reps_cell = sets_text
    elif sets_text and not planned:
        issues.append(f"sets: {sets_text}")

    sets, target, per_side, unread = parse_reps(reps_cell)
    issues += [f"reps: {u}" for u in unread]
    # One value for all sets: "3 | 12"
    if len(sets) == 1 and planned > 1 and not sets[0].warmup:
        sets = [Set([Segment(**vars(g)) for g in sets[0].segments]) for _ in range(planned)]
    # Sets written down without reps
    if not sets and planned and not unread:
        sets = [Set([Segment()]) for _ in range(planned)]

    loads, bodyweight, unread_w = parse_weight(weight_cell)
    issues += [f"weight: {u}" for u in unread_w]
    _apply_loads(sets, loads, issues)

    return Parsed(
        sets=sets,
        planned_sets=planned or len([s for s in sets if not s.warmup]),
        target=target,
        rest_sec=parse_rest(rest_cell),
        bodyweight_kg=bodyweight,
        per_side=per_side,
        issues=issues,
    )


def _apply_loads(sets: list[Set], loads: list[Load], issues: list[str]) -> None:
    if not sets or not loads:
        return
    if len(loads) == 1:
        per_set = [loads[0]] * len(sets)
    elif len(loads) == len(sets):
        per_set = loads
    else:
        # Warmup loads line up with warmup sets; the rest fill in order, the last one repeating
        work_loads = [l for l in loads if not l.warmup] or loads
        warm_loads = [l for l in loads if l.warmup]
        per_set = []
        wi = ki = 0
        for s in sets:
            if s.warmup and warm_loads:
                per_set.append(warm_loads[min(wi, len(warm_loads) - 1)])
                wi += 1
            else:
                per_set.append(work_loads[min(ki, len(work_loads) - 1)])
                ki += 1
        if len(loads) > len(sets):
            issues.append(f"weights: {len(loads)} values for {len(sets)} sets")
    for s, load in zip(sets, per_set):
        if load.warmup and not s.warmup and len(loads) == len(sets):
            s.warmup = True
        for g in s.segments:
            if g.side == "left" and load.left_kg is not None:
                g.kg = load.left_kg
            elif g.side == "right" and load.right_kg is not None:
                g.kg = load.right_kg
            elif load.left_kg is not None and g.side == "both" and len(s.segments) == 1:
                # "4/3" kg on one set: two sides
                s.segments = [
                    Segment(reps=g.reps, seconds=g.seconds, side="left", kg=load.left_kg, bands=list(load.bands)),
                    Segment(reps=g.reps, seconds=g.seconds, side="right", kg=load.right_kg, bands=list(load.bands)),
                ]
                break
            else:
                g.kg = load.kg
            if not g.bands:
                g.bands = list(load.bands)
