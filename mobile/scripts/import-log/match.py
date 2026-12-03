"""Matches the log's exercise names to the app's library and writes a map to review.

The map (exercise-map.csv) has one line per name, spelled any way ("Pullups", "pull ups"):
  action  use     -> the library exercise in library_id
          new     -> a new exercise named new_name, with kind and pattern as given
          section -> a section row ("WARMUP", "MAIN"), not an exercise
          skip    -> left out of the import
Edit the action, library_id or new_* columns and run the import again; your edits are kept.
"""

from __future__ import annotations

import csv
import difflib
import re
from dataclasses import dataclass
from pathlib import Path

# The app's short forms (src/workout/exerciseSearch.ts) and the log's own
ABBREVIATIONS = {
    "hspu": "handstand push up",
    "fl": "front lever",
    "hs": "handstand",
    "hp": "high parallettes",
    "lp": "low parallettes",
    "db": "dumbbell",
    "kb": "kettlebell",
    "bb": "barbell",
    "rdl": "romanian deadlift",
    "paralettes": "parallettes",
    "paralletes": "parallettes",
    "pushups": "push up",
    "pullups": "pull up",
    "chinups": "chin up",
    "situps": "sit up",
    # Spellings in the log
    "sidways": "sideways",
    "staright": "straight",
    "straigth": "straight",
    "tucked": "tuck",
    "reversed": "reverse",
    "dumbell": "dumbbell",
    "dragonflag": "dragon flag",
}

# Rows that start a part of the workout, not an exercise
SECTIONS = {
    "warmup": "warmup",
    "warmup end": "main",
    "main": "main",
    "main work start": "main",
    "main work": "main",
    "complementary": "accessory",
    "accessory": "accessory",
    "finisher": "accessory",
    "main finisher": "accessory",
    "planche prep": "accessory",
    "cooldown": "accessory",
}

FIELDS = ["log_name", "times", "action", "library_id", "library_name", "score",
          "new_name", "new_kind", "new_pattern", "variants"]


def clean_name(name: str) -> tuple[str, bool]:
    """Markdown off; returns the name and whether it was crossed out (skipped)."""
    struck = "~~" in name
    name = re.sub(r"~~|\*\*|<[^>]+>", "", name).replace("\xa0", " ").strip()
    return name, struck


def words(text: str, keep_brackets: bool = False) -> list[str]:
    text = text.lower()
    if not keep_brackets:
        text = re.sub(r"\(.*?\)", " ", text)  # "(hoia pöidlaga pealt)": a how-to, not the name
    text = re.sub(r"\s+r$", "", text)  # "Wrist curls R"
    text = re.sub(r"\b\d+(?:\.\d+)?r\b", " ", text)  # ring numbers: "Dips R7", "2R"
    text = re.sub(r"\br\d+\b", " ", text)
    out: list[str] = []
    for w in re.split(r"[^a-z0-9äöüõ]+", text):
        if not w:
            continue
        out += ABBREVIATIONS.get(w, w).split()
    return [w[:-1] if len(w) > 2 and w.endswith("s") and not w.endswith("ss") else w for w in out]


def key(text: str, keep_brackets: bool = False) -> str:
    return "".join(words(text, keep_brackets))


def section_of(name: str) -> str | None:
    return SECTIONS.get(" ".join(re.sub(r"[^a-z ]", " ", name.lower()).split()))


@dataclass
class Library:
    rows: list[dict]

    def __post_init__(self):
        self.by_key: dict[str, dict] = {}
        for r in sorted(self.rows, key=lambda r: r["archived"]):
            self.by_key.setdefault(key(r["name"]), r)
            # "Elevated Australian pull-up (belly to bar)" is found with its brackets too
            self.by_key.setdefault(key(r["name"], keep_brackets=True), r)
        self.word_sets = [(set(words(r["name"])), r) for r in self.rows if not r["archived"]]

    def best(self, name: str) -> tuple[dict | None, float]:
        k = key(name)
        if k in self.by_key:
            return self.by_key[k], 1.0
        mine = set(words(name))
        if not mine:
            return None, 0.0
        best, score = None, 0.0
        # "Pistol squats with block" is a Pistol squat done a certain way
        for lk, r in self.by_key.items():
            if len(lk) >= 5 and k.startswith(lk) and not r["archived"] and (best is None or len(lk) > len(key(best["name"]))):
                best, score = r, 0.75
        for theirs, r in self.word_sets:
            overlap = len(mine & theirs) / len(mine | theirs)
            if overlap < 0.3:
                continue
            s = 0.6 * overlap + 0.4 * difflib.SequenceMatcher(None, k, key(r["name"])).ratio()
            if s > score:
                best, score = r, s
        return best, round(score, 2)


KIND_WORDS = ("hold", "hang", "stretch", "plank", "lean", "sit", "system", "mobility", "pall")
PATTERN_WORDS = [
    ("wrist_forearm", ("wrist", "randme", "forearm", "finger", "sõrm", "palm", "supination", "pronation", "grip", "igor wrist")),
    ("vertical_pull", ("pull up", "pullup", "chin", "lat", "scapula pull", "hang")),
    ("horizontal_pull", ("row", "australian", "rear delt", "face pull")),
    ("straight_arm", ("front lever", "fl", "planche", "straight arm", "lever", "arm raise")),
    ("vertical_push", ("handstand", "hspu", "pike", "overhead", "shoulder press")),
    ("horizontal_push", ("push up", "pushup", "dip", "bench", "fly")),
    ("arms", ("tricep", "bicep", "curl")),
    ("legs", ("squat", "lunge", "leg", "calf", "shin", "deadlift", "glute", "hip", "adduct", "pistol", "nordic")),
    ("core", ("hollow", "plank", "core", "ab ", "compression", "l-sit", "bridge", "raise")),
    ("cardio", ("run", "jooks", "bike", "jump")),
]


def guess_new(name: str, seconds_share: float) -> tuple[str, str]:
    low = name.lower()
    kind = "time" if seconds_share > 0.5 or any(w in low for w in ("hold", "hang", "plank")) else "reps"
    for pattern, hints in PATTERN_WORDS:
        if any(h in low for h in hints):
            return kind, pattern
    return kind, "mobility"


def read_map(path: Path) -> dict[str, dict]:
    if not path.exists():
        return {}
    with path.open(newline="") as f:
        return {r["log_name"]: r for r in csv.DictReader(f)}


def build_map(names: dict[str, dict], library: Library, previous: dict[str, dict]) -> list[dict]:
    """names: log name key -> {"spellings": Counter, "seconds_share": float}"""
    out = []
    for k, info in sorted(names.items(), key=lambda kv: -sum(kv[1]["spellings"].values())):
        spellings = info["spellings"]
        display = spellings.most_common(1)[0][0]
        times = sum(spellings.values())
        if display in previous:
            row = dict(previous[display])
            row["times"] = str(times)
            row["variants"] = " / ".join(sorted(spellings))
            out.append(row)
            continue
        row = {f: "" for f in FIELDS}
        row.update(log_name=display, times=str(times), variants=" / ".join(sorted(spellings)))
        if section_of(display):
            row["action"] = "section"
            out.append(row)
            continue
        match, score = library.best(display)
        kind, pattern = guess_new(display, info["seconds_share"])
        row.update(new_name=display[0].upper() + display[1:], new_kind=kind, new_pattern=pattern)
        if match:
            row.update(library_id=match["id"], library_name=match["name"], score=f"{score:.2f}")
        row["action"] = "use" if match and score >= 0.95 else "check" if match and score >= 0.6 else "new"
        out.append(row)
    return out


def write_map(path: Path, rows: list[dict]) -> None:
    with path.open("w", newline="") as f:
        w = csv.DictWriter(f, FIELDS)
        w.writeheader()
        w.writerows(rows)
