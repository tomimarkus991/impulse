"""Turns Google Calendar exports into a migration that adds the training calendar from before
Impulse to its calendar.

  python3 build_migration.py <out.sql> <Trennid.ics> <main calendar.ics> [--dry]

The phone already has calendar events from December 2024 on, so only earlier events come over,
plus the 2025 competitions. Each event is classified by its title:

  Push, Pull, Legs, runs, physio and other training  a finished workout with no sets (source 'calendar')
  "PULL CANCELED because ..."                        a cancelled outcome (struck through) with the reason
  "PULL haige", "Haige ning puhkus"                  a sick outcome
  "PULL left shoulder pain"                          an injured outcome
  Rest, puhkus, "W1 START", "Deload end"             only the event

From the main calendar only training titles are read (see MAIN); everything personal stays out.
--dry prints the classification instead of writing SQL.
"""

from __future__ import annotations

import re
import sys
import uuid
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Europe/Tallinn")
# Events from here on are already on the phone
CUTOFF = date(2024, 12, 1)
NAMESPACE = uuid.UUID("5b1f6c2e-8d0a-4c3e-9a51-0c2d6f1e7a90")

PUSH, PULL, LEGS, REST, SICK = "#1e3a8a", "#BE6404", "#312e81", "#14532D", "#b91c1c"
RUN, COMPETITION, MARKER, OTHER = "#701a75", "#eab308", "#52525b", "#881337"

# Personal events in the Trennid calendar
SKIP = re.compile(r"juukselõikus|paadisõit|ortoking|onboarding call", re.I)
# The only events read from the main calendar
MAIN = re.compile(
    r"^(trenn|füsio(terap|teraapia)?\S*.*|sparta kalisteenika|.*jooks|kevad battles|"
    r"haapsalu spartakiaad|spordifestival kevad battles 2025)$", re.I)
COMPETITION_TITLE = re.compile(r"battles|spartakiaad|tipust topini|võistlus|sparta cup", re.I)
MARKER_TITLE = re.compile(
    r"^(w\d (start|end)|hyper (start|end)|strength start|load off week( end)?|deload (start|end)|"
    r"training cycle end|hanging challenge .*|rest or push pull)$", re.I)
RUN_TITLE = re.compile(r"jooks|\d+(\.\d+)?km|poolmaraton|team run|tiptop", re.I)
NAMED = {"push": ("Push", PUSH), "pull": ("Pull", PULL), "legs": ("Legs", LEGS),
         "rest": ("Rest", REST), "puhkus": ("Puhkus", REST), "füsio": ("Füsio", PUSH),
         "jalatrenn": ("Legs", LEGS)}
# Reasons and names, in English like the other outcomes
NOTES = {
    "pull canceled because of left shoulder pain on negative pullup part":
        ("cancelled", "Left shoulder pain on the pullup negative"),
    "pull canceled left shoulder rotator cuff pain": ("cancelled", "Left shoulder rotator cuff pain"),
    "pull left shoulder pain": ("injured", "Left shoulder pain"),
    "pull haige, tegin 2 forearm harjutust": ("sick", "Did 2 forearm exercises"),
}


def unfold(path: str) -> str:
    return open(path, encoding="utf-8").read().replace("\r\n", "\n").replace("\n ", "")


def field(block: str, key: str) -> tuple[str, str] | None:
    m = re.search(rf"^{key}((?:;[^:\n]*)?):(.*)$", block, re.M)
    return (m.group(1), m.group(2).strip()) if m else None


def when(params: str, value: str) -> datetime:
    """A DTSTART/DTEND as UTC; an all-day date is 10:00 Tallinn time."""
    if "VALUE=DATE" in params:
        return datetime.combine(datetime.strptime(value, "%Y%m%d").date(), time(10), TZ)
    if value.endswith("Z"):
        return datetime.strptime(value, "%Y%m%dT%H%M%SZ").replace(tzinfo=timezone.utc)
    return datetime.strptime(value, "%Y%m%dT%H%M%S").replace(tzinfo=TZ)


def events(path: str, main: bool) -> list[dict]:
    out = []
    for block in unfold(path).split("BEGIN:VEVENT")[1:]:
        summary = field(block, "SUMMARY")
        if not summary:
            continue
        title = summary[1].replace("\\,", ",").replace("\\;", ";").strip()
        description = (field(block, "DESCRIPTION") or ("", ""))[1]
        if main and (not MAIN.match(title) or "registering" in description):
            continue
        if SKIP.search(title):
            continue
        start = when(*field(block, "DTSTART"))
        end_field = field(block, "DTEND")
        end = when(*end_field) if end_field else start + timedelta(hours=1)
        if end_field and "VALUE=DATE" in end_field[0]:
            end = start + timedelta(hours=1)
        uid = field(block, "UID")[1]
        starts = [start]
        rule = field(block, "RRULE")
        if rule:
            starts = weekly(start, rule[1])
        for s in starts:
            out.append({"uid": uid, "title": title, "start": s, "end": s + (end - start)})
    return out


def weekly(start: datetime, rule: str) -> list[datetime]:
    """FREQ=WEEKLY with BYDAY and UNTIL, the only kind of training repeat in the exports."""
    parts = dict(p.split("=") for p in rule.split(";"))
    assert parts["FREQ"] == "WEEKLY" and "UNTIL" in parts, rule
    until = datetime.strptime(parts["UNTIL"], "%Y%m%dT%H%M%SZ").replace(tzinfo=timezone.utc)
    days = {"MO": 0, "TU": 1, "WE": 2, "TH": 3, "FR": 4, "SA": 5, "SU": 6}
    byday = {days[d] for d in parts.get("BYDAY", "").split(",") if d} or {start.weekday()}
    out, s = [], start
    while s <= until:
        if s.weekday() in byday:
            out.append(s)
        s += timedelta(days=1)
    return out


def classify(e: dict) -> dict | None:
    """The event's title and colour in Impulse, and its outcome; None leaves it out."""
    raw = e["title"]
    low = raw.lower()
    local = e["start"].astimezone(TZ).date()
    competition = bool(COMPETITION_TITLE.search(raw))
    if local >= CUTOFF and not competition:
        return None
    first = low.split()[0] if low.split() else ""
    status, note = NOTES.get(low, (None, None))
    if status is None and "canceled" in low:
        status = "cancelled"
    elif status is None and "haige" in low:
        status = "sick"
    if status:
        title, color = NAMED.get(first, ("Haige", SICK)) if first in ("push", "pull", "legs") \
            else ("Haige", SICK)
        return {"title": title, "color": color, "status": status, "note": note}
    if low in NAMED:
        title, color = NAMED[low]
        kind = None if color == REST else "finished"
        return {"title": title, "color": color, "status": kind, "note": None}
    if MARKER_TITLE.match(raw):
        return {"title": raw, "color": MARKER, "status": None, "note": None}
    color = COMPETITION if competition else RUN if RUN_TITLE.search(raw) else \
        PUSH if first.startswith("push") else PULL if first.startswith("pull") else OTHER
    return {"title": raw, "color": color, "status": "finished", "note": None}


def rows(trennid: str, main: str) -> list[dict]:
    out, seen = [], set()
    for e in events(trennid, False) + events(main, True):
        c = classify(e)
        if not c:
            continue
        key = (e["start"].astimezone(TZ).date(), c["title"].lower())
        if key in seen:
            continue
        seen.add(key)
        out.append({**c, "start": e["start"], "end": e["end"],
                    "id": str(uuid.uuid5(NAMESPACE, f"{e['uid']}:{e['start'].isoformat()}"))})
    return sorted(out, key=lambda r: r["start"])


def iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")


def sql(text: str | None) -> str:
    return "NULL" if text is None else "'" + text.replace("'", "''") + "'"


def migration(rs: list[dict]) -> str:
    values = ",\n".join(
        f"  ({sql(r['id'])}, {sql(r['title'])}, {sql(r['color'])}, {sql(iso(r['start']))}, "
        f"{sql(iso(r['end']))}, {sql(r['status'])}, {sql(r['note'])})" for r in rs)
    first, last = rs[0]["start"].strftime("%b %Y"), rs[-1]["start"].strftime("%b %Y")
    return f"""-- The training calendar from before Impulse (Google Calendar), {first} to {last}: {len(rs)} events.
-- Training is a finished workout with no sets (source 'calendar'); cancelled, sick and injured
-- days are those outcomes; rest days and block markers ("W1 START") are only events. Generated by
-- scripts/calendar-history/build_migration.py. Only a database with Notion workouts (Tomi's) gets
-- them, and an event already on that day with the same title is skipped.
CREATE TEMP TABLE `calendar_history` (`id` text, `title` text, `color` text, `start` text, `end` text, `status` text, `note` text);--> statement-breakpoint
INSERT INTO `calendar_history` VALUES
{values};--> statement-breakpoint
DELETE FROM `calendar_history`
WHERE NOT EXISTS (SELECT 1 FROM `workout` WHERE `source` = 'notion')
  OR `id` IN (SELECT `id` FROM `workout`)
  OR EXISTS (SELECT 1 FROM `event` e WHERE lower(e.`title`) = lower(`calendar_history`.`title`)
    AND date(e.`start`, '+3 hours') = date(`calendar_history`.`start`, '+3 hours'));--> statement-breakpoint
INSERT INTO `event` (`color`, `locked`, `start`, `end`, `title`, `presetId`)
SELECT `color`, 0, `start`, `end`, `title`, NULL FROM `calendar_history` ORDER BY `start`;--> statement-breakpoint
INSERT INTO `workout` (`id`, `eventId`, `presetId`, `status`, `startedAt`, `finishedAt`, `note`, `source`)
SELECT c.`id`, e.`id`, NULL, c.`status`, c.`start`, NULL, c.`note`, 'calendar'
FROM `calendar_history` c
JOIN `event` e ON e.`start` = c.`start` AND e.`title` = c.`title` AND e.`color` = c.`color`
  AND e.`presetId` IS NULL AND e.`id` NOT IN (SELECT `eventId` FROM `workout` WHERE `eventId` IS NOT NULL)
WHERE c.`status` IS NOT NULL;--> statement-breakpoint
DROP TABLE `calendar_history`;
"""


if __name__ == "__main__":
    out_path, trennid, main = sys.argv[1:4]
    rs = rows(trennid, main)
    if "--dry" in sys.argv:
        for r in rs:
            print(r["start"].astimezone(TZ).strftime("%Y-%m-%d %H:%M"), r["status"] or "-",
                  r["color"], r["title"], f"({r['note']})" if r["note"] else "")
        print(len(rs), "events,", sum(1 for r in rs if r["status"] == "finished"), "done")
    else:
        open(out_path, "w", encoding="utf-8").write(migration(rs))
        print(f"{len(rs)} events -> {out_path}")
