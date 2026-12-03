"""Reads the workout log's outline: which day each heading is, and the table rows under it.

The log is a Notion export: nested "- " bullets for year, month, week and day, with a markdown
table per workout. Headings changed over the two years:
  - "June 17, 2025 2:00 PM Pull 2h"       (summer 2025)
  - "03 pull push wrists" under a month    (autumn 2025 on)
  - "29 17:30 Pull 90"                     (2026: time and minutes)
  - "2 E PULL ..."                         (late 2026: Estonian weekday letter)
  - "~~20 push t 📉~~ skipped ..."         (a planned day that didn't happen)
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

MONTHS = [
    "january", "february", "march", "april", "may", "june",
    "july", "august", "september", "october", "november", "december",
]
# Estonian weekday initials: esmaspäev, teisipäev, kolmapäev, neljapäev, reede, laupäev, pühapäev
WEEKDAYS = {"e", "t", "k", "n", "r", "l", "p"}

# The workout log stops where the plans and measurements start
END_MARKERS = ("NEW WORKOUT PLAN", "# Gains", "# Templates")


@dataclass
class Row:
    name: str
    superset: str
    sets: str
    reps: str
    weight: str
    rest: str
    comment: str
    line: int


@dataclass
class Day:
    date: str  # YYYY-MM-DD
    title: str
    line: int
    time: str | None = None  # HH:MM
    minutes: int | None = None
    struck: bool = False  # the whole heading crossed out: planned but not done
    notes: list[str] = field(default_factory=list)
    rows: list[Row] = field(default_factory=list)


@dataclass
class Outline:
    days: list[Day]
    # Headings that look like a day but couldn't be read, with their line numbers
    unread: list[tuple[int, str]]


def _indent(line: str) -> int:
    return len(line) - len(line.lstrip(" "))


def _cells(line: str) -> list[str]:
    return [c.strip() for c in line.strip().strip("|").split("|")]


FULL_DATE = re.compile(
    r"^(?P<month>[A-Z][a-z]+) (?P<day>\d{1,2}), (?P<year>20\d\d)"
    r"(?: (?P<h>\d{1,2}):(?P<m>\d\d) (?P<ampm>[AP]M))?\s*(?P<rest>.*)$"
)
DAY_FIRST = re.compile(r"^(?P<day>\d{1,2})(?!\d|\.\d| ?- ?\d)\s*(?P<rest>.*)$")
TIME = re.compile(r"^(?P<h>\d{1,2})[:.](?P<m>\d\d)\b\s*(?P<rest>.*)$")
TRAILING_MINUTES = re.compile(
    r"\s+(?:(?P<h>\d+(?:\.\d+)?)\s*h(?:\s*(?P<hm>\d+)\s*m(?:in)?)?|(?P<m>\d+)\s*(?:m|min)?)$",
    re.IGNORECASE,
)


def _minutes(title: str) -> tuple[str, int | None]:
    """'Pull 2h' -> ('Pull', 120); 'Pull 90' -> ('Pull', 90); 'Forearms 1h 40m' -> 100."""
    m = TRAILING_MINUTES.search(title)
    if not m:
        return title, None
    if m.group("h"):
        total = round(float(m.group("h")) * 60) + int(m.group("hm") or 0)
    else:
        total = int(m.group("m"))
    # A bare small number at the end is part of the title ("HS Block 1"), not a duration
    if total < 15:
        return title, None
    return title[: m.start()].strip(), total


def _clean_title(text: str) -> tuple[str, bool]:
    """Strips markdown; returns the title and whether its first part was crossed out."""
    struck = text.startswith("~~")
    text = re.sub(r"~~(.*?)~~", r"\1", text)
    text = re.sub(r"\*\*(.*?)\*\*", r"\1", text)
    text = re.sub(r"<[^>]+>", "", text)
    return text.strip(), struck


def parse_heading(text: str, year: int, month: int) -> dict | None:
    """One day heading -> its date and title, or None when the text isn't a day heading."""
    raw, struck = _clean_title(text)

    full = FULL_DATE.match(raw)
    if full and full.group("month").lower() in MONTHS:
        mon = MONTHS.index(full.group("month").lower()) + 1
        time = None
        if full.group("h"):
            h = int(full.group("h")) % 12 + (12 if full.group("ampm") == "PM" else 0)
            time = f"{h:02d}:{full.group('m')}"
        title, minutes = _minutes(full.group("rest").strip())
        return {
            "date": f"{full.group('year')}-{mon:02d}-{int(full.group('day')):02d}",
            "time": time,
            "minutes": minutes,
            "title": title,
            "struck": struck,
        }

    first = DAY_FIRST.match(raw)
    if not first:
        return None
    day = int(first.group("day"))
    if not 1 <= day <= 31:
        return None
    rest = first.group("rest")
    time = None
    t = TIME.match(rest)
    if t and int(t.group("h")) < 24:
        time = f"{int(t.group('h')):02d}:{t.group('m')}"
        rest = t.group("rest")
    # "2 E PULL": the weekday letter goes
    words = rest.split()
    if words and words[0].lower() in WEEKDAYS:
        rest = " ".join(words[1:])
    title, minutes = _minutes(rest.strip())
    return {
        "date": f"{year}-{month:02d}-{day:02d}",
        "time": time,
        "minutes": minutes,
        "title": title,
        "struck": struck,
    }


WEEK_RANGE = re.compile(r"^\d{1,2}(?:\.\d{1,2})?\s*-\s*\d{1,2}(?:\.\d{1,2})?\s*$")


def read_outline(text: str) -> Outline:
    lines = text.split("\n")
    days: list[Day] = []
    unread: list[tuple[int, str]] = []
    year = month = None
    current: Day | None = None
    current_indent = -1

    wrapped: tuple[int, str] | None = None
    for number, line in enumerate(lines, start=1):
        if any(line.lstrip().startswith(m) for m in END_MARKERS):
            break
        stripped = line.strip()
        # A long cell wraps onto the next lines; the row ends at the line ending in "|"
        if wrapped is not None:
            start, so_far = wrapped
            joined = f"{so_far} {stripped}".strip()
            if not joined.endswith("|"):
                wrapped = (start, joined)
                continue
            wrapped, stripped, number = None, joined, start
        elif stripped.startswith("|") and not stripped.endswith("|"):
            wrapped = (number, stripped)
            continue
        if not stripped:
            continue

        if stripped.startswith("|"):
            if current is None:
                continue
            cells = _cells(stripped)
            # The header and the --- line
            if cells[0].startswith("**Name") or set("".join(cells)) <= set("-: "):
                continue
            extra = len(cells) - 7
            if extra > 0:
                # A "|" inside a cell. Text where the superset letter goes means the name had it
                # ("1st HP and wall | 2nd hspu with wall | ..."); otherwise the reps did
                # ("12 - 9/3|2B - 7/4|2B")
                if len(cells[1]) > 2 and cells[1] != "-":
                    cells = [" | ".join(cells[: extra + 1])] + cells[extra + 1 :]
                else:
                    cells = cells[:3] + ["|".join(cells[3 : 4 + extra])] + cells[4 + extra :]
            cells += [""] * (7 - len(cells))
            name, superset, sets, reps, weight, rest, comment = cells[:7]
            current.rows.append(Row(name, superset, sets, reps, weight, rest, comment, number))
            continue

        if not stripped.startswith("- "):
            # Free text under a day ("did some pullups, pushups and chair dips")
            if current is not None and _indent(line) > current_indent:
                current.notes.append(stripped)
            continue

        text = stripped[2:].strip()
        indent = _indent(line)
        if re.fullmatch(r"20\d\d", text):
            year, month, current = int(text), None, None
            continue
        if text.lower() in MONTHS:
            month, current = MONTHS.index(text.lower()) + 1, None
            continue
        if WEEK_RANGE.match(text):
            current = None
            continue
        if year is None or month is None:
            continue
        if current is not None and indent > current_indent:
            # A bullet under a day is part of its notes
            current.notes.append(text)
            continue

        heading = parse_heading(text, year, month)
        if heading is None:
            unread.append((number, text))
            current = None
            continue
        current = Day(line=number, notes=[], rows=[], **heading)
        current_indent = indent
        days.append(current)

    _fix_months(days)
    return Outline(days, unread)


def _shift_month(date: str, by: int) -> str:
    year, month, day = (int(x) for x in date.split("-"))
    month += by
    year += (month - 1) // 12
    month = (month - 1) % 12 + 1
    return f"{year}-{month:02d}-{day:02d}"


def _fix_months(days: list[Day]) -> None:
    """A month's list sometimes starts with the last days of the month before (29, 30, 31, 1, 2,
    ...) or ends with the first of the next (..., 30, 31, 1). Where the day numbers drop, the
    longest run is the month itself; runs before it move back a month, runs after it forward."""
    by_month: dict[str, list[Day]] = {}
    for d in days:
        by_month.setdefault(d.date[:7], []).append(d)
    for block in by_month.values():
        runs: list[list[Day]] = [[block[0]]]
        for prev, d in zip(block, block[1:]):
            if int(d.date[8:]) < int(prev.date[8:]):
                runs.append([])
            runs[-1].append(d)
        if len(runs) == 1:
            continue
        main = max(range(len(runs)), key=lambda i: len(runs[i]))
        for i, run in enumerate(runs):
            for d in run:
                d.date = _shift_month(d.date, (i > main) - (i < main))
