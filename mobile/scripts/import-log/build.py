"""Merges the workout log into an Impulse backup.

  python3 build.py <backup.json | phone db.db> <docs/## Workouts.md> <out dir> [scale export.csv]

Writes into <out dir>:
  exercise-map.csv   log names -> library exercises; edit it and run again
  impulse-import.json  the backup with the log merged in, to restore in the app
  report.md          what was imported, what was left out and what couldn't be read

Runs are repeatable: ids come from the log's line numbers, so running again gives the same rows.
Nothing in the backup is changed or removed; workouts, events, exercises and bands are only added.
"""

from __future__ import annotations

import collections
import json
import re
import sqlite3
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from cells import Band, Parsed, parse_row
from match import (Library, build_map, clean_name, key, read_map, section_of, write_map)
from structure import Day, read_outline

TZ = ZoneInfo("Europe/Tallinn")
# The app's library: an exercise added to it after the backup was made can still be mapped to
SEED = {e["id"]: e for e in json.loads(
    (Path(__file__).resolve().parents[2] / "src/db/seed/exercises.json").read_text())}
NAMESPACE = uuid.UUID("6f1d3c52-6a4e-4f7e-9a51-6c3b1a0e2d10")
# A heading's first word -> preset title. Everything else is a titled event without a preset.
PRESET_WORDS = {"push": "Push", "pull": "Pull", "legs": "Legs", "rest": "Rest", "puhkus": "Rest",
                "ronimine": "Ronimine", "haige": "Haige", "sick": "Haige", "handstand": "handstand"}
# A number this big in the weight column of a bodyweight exercise is the total (bodyweight + load)
TOTAL_FROM_KG = 50
BAND_BRANDS = {"G": "Gornation", "R": "Red", "B": "Blue"}
BAND_STRENGTH = {"1": "light", "2": "medium", "3": "heavy", "4": "extra_heavy"}
# The assistance each band is rated for, in kg: (brand or colour, number)
BAND_KG = {("G", "1"): (2, 7), ("G", "2"): (5, 15), ("G", "3"): (10, 30), ("R", "2"): (5, 15),
           ("green", ""): (10, 30)}
COLOUR_STRENGTH = {"green": "heavy"}
BAND_IMAGE = {"light": "band-thin", "medium": "band-medium", "heavy": "band-thick",
              "extra_heavy": "band-extra-thick"}
BAND_COLOR = {"G": "#a1a1aa", "R": "#dc2626", "B": "#2563eb", "green": "#16a34a",
              "red": "#dc2626", "blue": "#2563eb", "black": "#18181b", "yellow": "#eab308"}


def stable_id(*parts) -> str:
    return str(uuid.uuid5(NAMESPACE, "|".join(str(p) for p in parts)))


def iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")


def local_date(iso_text: str) -> str:
    return datetime.fromisoformat(iso_text.replace("Z", "+00:00")).astimezone(TZ).date().isoformat()


# ---------- the backup ----------


def seeded_row(e: dict) -> dict:
    """A library exercise as the app seeds it: the phone's columns; the rest stays the library's."""
    return {"id": e["id"], "name": e["name"], "kind": e["kind"], "perSide": e["perSide"],
            "loadStyle": e["loadStyle"], "pattern": e["pattern"],
            "areas": json.dumps(e["areas"]), "archived": False, "image": None,
            "video": None, "muscles": None, "gluteParts": None, "equipment": None,
            "level": None, "instructions": None, "progressions": None}


def upgrade_v1(data: dict) -> dict:
    """A v1 backup (events and presets only) as the app restores it: no workouts, the whole library."""
    return {**data, "version": 2, "sourceVersion": 2, "equipment": [],
            "exercises": [seeded_row(e) for e in SEED.values()], "templateItems": [],
            "workouts": [], "workoutExercises": [], "workoutSets": [], "workoutSetSegments": []}


def load_base(path: Path) -> dict:
    if path.suffix == ".json":
        data = json.loads(path.read_text())
        return upgrade_v1(data) if data["version"] == 1 else data
    # A copy of the phone's database, for trying the import before exporting a backup
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row

    def table(name, bools=()):
        rows = [dict(r) for r in db.execute(f"select * from {name}")]
        for r in rows:
            for b in bools:
                r[b] = bool(r[b])
        return rows

    return {
        "app": "impulse", "version": 2, "sourceVersion": 2,
        "exportedAt": iso(datetime.now(timezone.utc)),
        "events": table("event", ["locked"]),
        "presets": table("preset", ["locked", "pinned", "archived"]),
        "equipment": table("equipment", ["archived"]),
        "exercises": table("exercise", ["archived", "perSide"]),
        "templateItems": table("template_item"),
        "workouts": table("workout"),
        "workoutExercises": table("workout_exercise"),
        "workoutSets": table("workout_set", ["warmup"]),
        "workoutSetSegments": table("workout_set_segment"),
    }


# ---------- bodyweight ----------


def bodyweight_in_title(title: str) -> float | None:
    m = re.search(r"\b(\d{2}(?:[.,]\d)?)\s*kg\b", title, re.IGNORECASE)
    return float(m[1].replace(",", ".")) if m and 50 <= float(m[1].replace(",", ".")) <= 120 else None


def read_scale_csv(path: Path) -> list[tuple[str, float]]:
    """A scale app export: Date,Weight rows."""
    import csv
    with path.open(newline="") as f:
        return [(r["Date"][:10], float(r["Weight"])) for r in csv.DictReader(f) if r.get("Weight")]


GAINS_MONTHS = {"jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6, "jul": 7, "aug": 8,
                "sep": 9, "oct": 10, "nov": 11, "dec": 12}


def read_gains(text: str) -> list[tuple[str, float]]:
    """'- 15.02 76kg' and '- 1 dec 78kg' under a year bullet in the log's # Gains section."""
    section = text.split("# Gains", 1)[-1].split("# Templates", 1)[0]
    out, year = [], None
    for line in section.splitlines():
        t = line.strip().lstrip("- ").strip()
        if re.fullmatch(r"20\d\d", t):
            year = int(t)
            continue
        m = re.fullmatch(r"(\d{1,2})\.(\d{1,2})\s+(\d{2}(?:[.,]\d)?)\s*kg", t, re.I)
        if m and year:
            out.append((f"{year}-{int(m[2]):02d}-{int(m[1]):02d}", float(m[3].replace(",", "."))))
            continue
        m = re.fullmatch(r"(\d{1,2})\s+([a-z]{3})[a-z]*\s+(\d{2}(?:[.,]\d)?)\s*kg", t, re.I)
        if m and year and m[2].lower() in GAINS_MONTHS:
            out.append((f"{year}-{GAINS_MONTHS[m[2].lower()]:02d}-{int(m[1]):02d}", float(m[3].replace(",", "."))))
    return out


def estimate_bodyweight(points: list[tuple[str, float]], date: str) -> float | None:
    """On the line between the weigh-ins before and after; the nearest one outside them."""
    if not points:
        return None
    before = [p for p in points if p[0] <= date]
    after = [p for p in points if p[0] >= date]
    if not before:
        return after[0][1]
    if not after:
        return before[-1][1]
    (d0, w0), (d1, w1) = before[-1], after[0]
    if d0 == d1:
        return w0
    t0, t1, t = (datetime.fromisoformat(x).toordinal() for x in (d0, d1, date))
    return round(w0 + (w1 - w0) * (t - t0) / (t1 - t0), 1)


# ---------- the import ----------


class Import:
    def __init__(self, base: dict, days: list[Day], mapping: dict[str, dict]):
        self.base = base
        self.days = days
        self.mapping = mapping
        self.presets = {p["title"].lower(): p for p in base["presets"]}
        self.exercises = {e["id"]: e for e in base["exercises"]}
        self.events_by_date: dict[str, list[dict]] = collections.defaultdict(list)
        for e in base["events"]:
            self.events_by_date[local_date(e["start"])].append(e)
        self.event_has_workout = {w["eventId"] for w in base["workouts"] if w.get("eventId") is not None}
        self.next_event_id = max([e["id"] for e in base["events"]], default=0) + 1
        self.bands: dict[tuple[str, str], dict] = {}
        self.new_exercises: dict[str, dict] = {}
        self.out = {k: [] for k in ("events", "equipment", "exercises", "workouts",
                                    "workoutExercises", "workoutSets", "workoutSetSegments")}
        self.report = collections.defaultdict(list)
        # Weigh-ins (scale export and "# Gains"); days in between are on a line between them
        self.weighins: list[tuple[str, float]] = []

    # --- presets and events ---

    def preset_for(self, title: str) -> dict | None:
        for word in re.findall(r"[a-zäöüõ]+", title.lower()):
            if word in PRESET_WORDS:
                return self.presets.get(PRESET_WORDS[word].lower())
            break
        return None

    def event_for(self, day: Day, preset: dict | None) -> tuple[dict, bool]:
        """The calendar event this day's workout belongs to, and whether it was made now."""
        first = (re.findall(r"[a-zäöüõ]+", day.title.lower()) or [""])[0]
        for e in self.events_by_date.get(day.date, []):
            theirs = (re.findall(r"[a-zäöüõ]+", e["title"].lower()) or [""])[0]
            if theirs == first or (preset and e["title"].lower() == preset["title"].lower()):
                if e["id"] not in self.used_events:
                    return e, False
        start = datetime.fromisoformat(day.date).replace(tzinfo=TZ)
        # "PULL L", "Pull 110 partial": a preset's day is called by the preset's name
        title = preset["title"] if preset else short_title(day.title)
        event = {
            "id": self.next_event_id,
            "color": preset["color"] if preset else "#52525b",
            "locked": False,
            "start": iso(start),
            "end": iso(start + timedelta(hours=2)),
            "title": title,
            "presetId": preset["id"] if preset else None,
        }
        self.next_event_id += 1
        self.events_by_date[day.date].append(event)
        self.out["events"].append(event)
        return event, True

    # --- exercises and bands ---

    def exercise_for(self, name: str, parsed: Parsed) -> str | None:
        row = self.mapping.get(name)
        if row is None:
            return None
        if row["action"] in ("use", "check") and row["library_id"] in self.exercises:
            return row["library_id"]
        if row["action"] in ("use", "check") and row["library_id"] in SEED:
            ex = seeded_row(SEED[row["library_id"]])
            self.exercises[ex["id"]] = ex
            self.out["exercises"].append(ex)
            return ex["id"]
        if row["action"] not in ("new", "use", "check"):
            return None
        new_name = row["new_name"] or name
        ex_id = stable_id("exercise", new_name.lower())
        if ex_id not in self.new_exercises:
            ex = {
                "id": ex_id, "name": new_name, "kind": row["new_kind"] or "reps",
                "perSide": parsed.per_side, "loadStyle": "bodyweight",
                "pattern": row["new_pattern"] or "mobility", "areas": "[]", "archived": False,
                "image": None, "video": None, "muscles": None, "gluteParts": None,
                "equipment": None, "level": None, "instructions": None,
                "progressions": None,
            }
            self.new_exercises[ex_id] = ex
            self.exercises[ex_id] = ex
            self.out["exercises"].append(ex)
        return ex_id

    @staticmethod
    def side(exercise: dict, side: str, right_only: bool) -> str:
        if right_only and side == "both":
            return "right"
        # "3/2" on an exercise done with both sides at once is two parts of the set ("ette/taha",
        # 3 HSPU then 2 on a stool), not left and right
        if side in ("left", "right") and not exercise["perSide"]:
            return "both"
        return side

    def band_id(self, band: Band) -> str:
        k = (band.brand, band.size)
        if k not in self.bands and band.brand == "G":
            # A Gornation band of that strength already saved in the app is that band
            strength = BAND_STRENGTH.get(band.size.split(".")[0])
            saved = [e for e in self.base["equipment"]
                     if (e.get("brand") or "").lower() == "gornation" and e["strength"] == strength]
            if len(saved) == 1:
                self.bands[k] = saved[0]
        if k not in self.bands:
            if band.size:
                strength = BAND_STRENGTH.get(band.size.split(".")[0], "medium")
                name = f"{BAND_BRANDS.get(band.brand, band.brand)} band {band.size}"
            else:
                strength = COLOUR_STRENGTH.get(band.brand, "medium")
                name = f"{band.brand.capitalize()} band"
            row = {
                "id": stable_id("band", *k), "type": "band", "name": name,
                "brand": "Gornation" if band.brand == "G" else None, "strength": strength,
                "color": BAND_COLOR.get(band.brand, "#a1a1aa"), "image": BAND_IMAGE[strength],
                "assistKg": BAND_KG.get(k, (None, None))[0],
                "assistKgMax": BAND_KG.get(k, (None, None))[1],
                "position": len(self.base["equipment"]) + len(self.bands), "archived": False,
            }
            self.bands[k] = row
            self.out["equipment"].append(row)
        return self.bands[k]["id"]

    # --- days ---

    @staticmethod
    def written_bodyweight(day: Day, parsed_rows) -> float | None:
        bw = bodyweight_in_title(day.title) or next(
            (bodyweight_in_title(n) for n in day.notes if re.fullmatch(r"\s*\d{2}(?:[.,]\d)?\s*kg\s*", n, re.I)), None)
        for _, p in parsed_rows:
            bw = bw or p.bodyweight_kg
        return bw

    def run(self):
        self.used_events: set[int] = set()
        # Bodyweights written in the log are weigh-ins too
        written = []
        for day in self.days:
            if day.rows and not day.struck:
                bw = self.written_bodyweight(day, [(r, parse_row(r.sets, r.reps, r.weight, r.rest)) for r in day.rows])
                if bw:
                    written.append((day.date, bw))
        merged = dict(self.weighins)
        merged.update(dict(written))
        self.weighins = sorted(merged.items())
        for day in self.days:
            if day.struck:
                self.report["struck days"].append(day)
                continue
            if not day.rows:
                self.day_without_rows(day)
                continue
            self.workout(day)

    def day_without_rows(self, day: Day):
        """Rest, sick and physio days: an event when the calendar has none that day."""
        if not day.title or self.events_by_date.get(day.date):
            return
        preset = self.preset_for(day.title)
        event, _ = self.event_for(day, preset)
        self.report["events for days without a workout"].append((day, event))

    def workout(self, day: Day):
        preset = self.preset_for(day.title)
        event, created = self.event_for(day, preset)
        if event["id"] in self.event_has_workout:
            self.report["already logged in the app"].append(day)
            return
        self.used_events.add(event["id"])
        if created:
            self.report["new events"].append((day, event))

        parsed_rows = [(r, parse_row(r.sets, r.reps, r.weight, r.rest)) for r in day.rows]
        bw = self.written_bodyweight(day, parsed_rows)
        if bw:
            self.report["bodyweight written"].append(day)
        else:
            bw = estimate_bodyweight(self.weighins, day.date)
            if bw:
                self.report["bodyweight estimated"].append(day)

        start = datetime.fromisoformat(f"{day.date}T{day.time or '12:00'}").replace(tzinfo=TZ)
        workout_id = stable_id("workout", day.date, day.line)
        note_lines = [day.title] + day.notes
        workout = {
            "id": workout_id, "eventId": event["id"], "presetId": preset["id"] if preset else None,
            "status": "finished", "startedAt": iso(start),
            # No duration in the log: no finish time, so the app shows none
            "finishedAt": iso(start + timedelta(minutes=day.minutes)) if day.minutes else None,
            "bodyweightKg": bw,
            "programLabel": None, "note": "\n".join(n for n in note_lines if n).strip() or None,
            "source": "notion",
        }
        self.out["workouts"].append(workout)
        self.event_has_workout.add(event["id"])

        section = "main"
        position = 0
        for row, parsed in parsed_rows:
            name, struck = clean_name(row.name)
            # "Wrist curls R": done with the right hand only (the left was broken, autumn 2025)
            right_only = bool(re.search(r"\sR$", name))
            sec = section_of(name)
            if sec:
                section = sec
                continue
            if not name:
                continue
            action = (self.mapping.get(name) or {}).get("action")
            if action == "note":
                # A remark written in the name column: it belongs to the workout's note
                text = " ".join(x for x in (row.name.strip(), row.comment.strip()) if x)
                if text not in (workout["note"] or ""):
                    workout["note"] = "\n".join(x for x in (workout["note"], text) if x)
                continue
            if action == "skip":
                self.report["rows skipped by the map"].append((day, row))
                continue
            ex_id = self.exercise_for(name, parsed)
            if ex_id is None:
                self.report["rows left out"].append((day, row))
                continue
            we_id = stable_id("workout_exercise", row.line)
            superset = row.superset.strip()
            raw = " | ".join(f"{label} {value}" for label, value in
                             (("sets", row.sets), ("reps", row.reps), ("weight", row.weight),
                              ("rest", row.rest)) if value.strip())
            note = "\n".join(x for x in (row.comment.strip(), f"Log: {raw}" if raw else "") if x)
            self.out["workoutExercises"].append({
                "id": we_id, "workoutId": workout_id, "exerciseId": ex_id, "position": position,
                "section": section,
                "supersetGroup": superset if re.fullmatch(r"[A-Z0-9]", superset) else None,
                "plannedSets": parsed.planned_sets,
                "targetMin": parsed.target[0] if parsed.target else None,
                "targetMax": parsed.target[1] if parsed.target else None,
                "restSec": parsed.rest_sec, "status": "skipped" if struck else "planned",
                "note": note or None,
            })
            position += 1
            if parsed.issues:
                self.report["cells not fully read"].append((day, row, parsed.issues))
            if struck:
                continue
            exercise = self.exercises[ex_id]
            for i, s in enumerate(parsed.sets):
                set_id = stable_id("set", row.line, i)
                self.out["workoutSets"].append({
                    "id": set_id, "workoutExerciseId": we_id, "position": i, "warmup": s.warmup,
                    "completedAt": iso(start + timedelta(seconds=i + 1)), "tags": "[]", "note": None,
                })
                for j, g in enumerate(s.segments):
                    load, total = self.load(exercise, g.kg, bw)
                    self.out["workoutSetSegments"].append({
                        "id": stable_id("segment", row.line, i, j), "workoutSetId": set_id,
                        "position": j, "kind": g.kind,
                        "side": self.side(exercise, g.side, right_only),
                        "reps": g.reps,
                        "seconds": g.seconds, "loadKg": load,
                        "bands": json.dumps([{"equipmentId": self.band_id(b), "wraps": b.wraps}
                                             for b in g.bands], separators=(",", ":")),
                        "totalKg": total,
                    })

    @staticmethod
    def load(exercise: dict, kg: float | None, bw: float | None) -> tuple[float | None, float | None]:
        if exercise.get("loadStyle") == "external":
            return kg, kg
        if kg is not None and kg >= TOTAL_FROM_KG:
            return (round(kg - bw, 2) if bw else None), kg
        return kg, (bw + (kg or 0) if bw else None)

    def merged(self) -> dict:
        out = dict(self.base)
        out["exportedAt"] = iso(datetime.now(timezone.utc))
        for k, rows in self.out.items():
            out[k] = list(self.base.get(k, [])) + rows
        return out


def short_title(title: str) -> str:
    """'Forearms A 60 haige (taastumine ...)' -> 'Forearms A'; long notes stay in the workout."""
    title = re.split(r"[(—📉🟡🟢🔴]|\s-{2,}|\s—", title)[0].strip()
    return title[:40].strip() or "Workout"


# ---------- the map ----------


def log_names(days: list[Day]) -> dict[str, dict]:
    names: dict[str, dict] = {}
    for d in days:
        for r in d.rows:
            n, _ = clean_name(r.name)
            if not n:
                continue
            info = names.setdefault(key(n) or n, {"spellings": collections.Counter(), "sec": [0, 0]})
            info["spellings"][n] += 1
            for s in parse_row(r.sets, r.reps, r.weight, r.rest).sets:
                for g in s.segments:
                    info["sec"][0] += g.seconds is not None
                    info["sec"][1] += 1
    for info in names.values():
        info["seconds_share"] = info["sec"][0] / max(1, info["sec"][1])
    return names


def mapping_by_spelling(rows: list[dict]) -> dict[str, dict]:
    out = {}
    for r in rows:
        for spelling in r["variants"].split(" / "):
            out[spelling] = r
    return out


def main(base_path: str, log_path: str, out_dir: str, scale_csv: str | None = None):
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    base = load_base(Path(base_path))
    days = read_outline(Path(log_path).read_text()).days

    map_path = out / "exercise-map.csv"
    library = Library([{"id": e["id"], "name": e["name"], "archived": bool(e["archived"])}
                       for e in base["exercises"]])
    rows = build_map(log_names(days), library, read_map(map_path))
    write_map(map_path, rows)

    job = Import(base, days, mapping_by_spelling(rows))
    log_text = Path(log_path).read_text()
    job.weighins = read_gains(log_text) + (read_scale_csv(Path(scale_csv)) if scale_csv else [])
    job.run()
    (out / "impulse-import.json").write_text(json.dumps(job.merged(), ensure_ascii=False))
    from report import write_report
    write_report(out / "report.md", job, rows)
    counts = {k: len(v) for k, v in job.out.items()}
    print(json.dumps(counts))
    print(f"Wrote {out / 'impulse-import.json'}, {map_path} and {out / 'report.md'}")


if __name__ == "__main__":
    main(*sys.argv[1:5])
