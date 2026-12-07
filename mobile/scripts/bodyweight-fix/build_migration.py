"""Turns a backup into a migration that fixes the Notion sets where the log's weight was read wrong.

  python3 build_migration.py <impulse-backup.json> <out.sql>

The Notion log's "weight" column held three kinds of number, and the import read some as added kg:
- bw: the bodyweight itself ("BW 73", "weight 79") became a tiny load, 73 - 73.1 = -0.1 kg. Such a
  set gets no load and bodyweight as its total, and that number becomes the workout's bodyweight
  (a weigh-in), so the rest of that workout is worked out again from it: a set whose total the log
  wrote ("91 (+12)") keeps it and its load becomes total - bodyweight; any other set keeps its load.
- step: a Bent-arm hold progression ("legs on ground", "tuck") read as kg. No load.
- total: bodyweight plus load written as one number (89 for a +10 pull-up) read as added kg.
- squat: Squat was weighted (external), but the log wrote bodyweight totals ("80", "BW"). Squat
  becomes bodyweight style and the load is the total minus bodyweight.

Every UPDATE names one row by id and only runs while that row still has the value the backup had,
so sets edited since then, and other people's databases, are left alone.
"""

from __future__ import annotations

import json
import re
import sys

SQUAT = "3bfe5efd-84f9-48f9-92b4-b3b72a442804"


def weight_part(note: str | None) -> str:
    m = re.search(r"weight ([^|]*)", note or "")
    return m.group(1) if m else ""


def big_numbers(text: str) -> set[int]:
    return {round(float(n)) for n in re.findall(r"\d+(?:\.\d+)?", text) if float(n) >= 50}


def kg(v: float | None) -> float | None:
    return None if v is None else round(v, 1)


def lit(v) -> str:
    if v is None:
        return "NULL"
    if isinstance(v, str):
        return "'" + v.replace("'", "''") + "'"
    return repr(float(v)).rstrip("0").rstrip(".") if isinstance(v, float) else str(v)


def build(b: dict) -> tuple[list[dict], dict[str, tuple], bool]:
    W = {w["id"]: w for w in b["workouts"]}
    WE = {x["id"]: x for x in b["workoutExercises"]}
    S = {x["id"]: x for x in b["workoutSets"]}
    E = {x["id"]: x for x in b["exercises"]}
    rows = []
    for g in b["workoutSetSegments"]:
        s = S[g["workoutSetId"]]
        we = WE[s["workoutExerciseId"]]
        w, e = W[we["workoutId"]], E[we["exerciseId"]]
        if w["source"] != "notion":
            continue
        rows.append((g, w, e, weight_part(we["note"])))

    fixes: list[dict] = []
    weighins: dict[str, float] = {}
    for g, w, e, wp in rows:
        load, total = g["loadKg"], g["totalKg"]
        if e["loadStyle"] != "bodyweight" or load in (None, 0):
            continue
        if -3 < load < 3 and total is not None and round(total) in big_numbers(wp):
            weighins[w["id"]] = total
            fixes.append(dict(seg=g, kind="bw"))
        elif re.search(r"legs on ground|tuck", wp) and load <= 6:
            fixes.append(dict(seg=g, kind="step"))
        elif load >= 50 and w["bodyweightKg"]:
            fixes.append(dict(seg=g, kind="total"))
    squat = [
        (g, w) for g, w, e, wp in rows
        if e["id"] == SQUAT and e["loadStyle"] == "external" and w["bodyweightKg"]
        and ((g["loadKg"] or 0) >= 60 or "BW" in wp)
    ]
    fixes += [dict(seg=g, kind="squat") for g, _ in squat]

    bw_of = {wid: weighins.get(wid, w["bodyweightKg"]) for wid, w in W.items()}
    done = {f["seg"]["id"] for f in fixes}
    workout_of = {g["id"]: w for g, w, _, _ in rows}
    for f in fixes:
        g, w = f["seg"], workout_of[f["seg"]["id"]]
        bw = bw_of[w["id"]]
        if f["kind"] in ("bw", "step"):
            f["new"] = (None, kg(bw))
        elif f["kind"] == "total":
            f["new"] = (kg(g["loadKg"] - bw), kg(g["loadKg"]))
        else:
            nl = kg(g["loadKg"] - bw) if g["loadKg"] else None
            f["new"] = (nl, kg(bw + (nl or 0)))
    # The rest of each weighed workout's bodyweight-style sets, from the weighed bodyweight
    for g, w, e, wp in rows:
        if w["id"] not in weighins or g["id"] in done or e["loadStyle"] != "bodyweight":
            continue
        bw, load, total = weighins[w["id"]], g["loadKg"], g["totalKg"]
        if load is None:
            new = (None, kg(bw)) if total is not None else (None, None)
        elif total is not None and round(total) in big_numbers(wp):
            new = (kg(total - bw), kg(total))
        else:
            new = (load, kg(bw + load))
        if new != (load, total):
            fixes.append(dict(seg=g, kind="reweigh", new=new))
    workouts = {wid: (W[wid]["bodyweightKg"], kg(v)) for wid, v in weighins.items() if W[wid]["bodyweightKg"] != kg(v)}
    return fixes, workouts, bool(squat)


def sql(fixes: list[dict], workouts: dict[str, tuple], squat: bool) -> str:
    out = [
        "-- Notion sets where the log's weight was read as added kg (scripts/bodyweight-fix). Each row",
        "-- changes only while it still has the imported value.",
    ]
    stmts = []
    for wid, (old, new) in sorted(workouts.items()):
        stmts.append(f"UPDATE `workout` SET `bodyweightKg` = {lit(new)} WHERE `id` = {lit(wid)} AND `bodyweightKg` IS {lit(old)};")
    if squat:
        stmts.append(f"UPDATE `exercise` SET `loadStyle` = 'bodyweight' WHERE `id` = {lit(SQUAT)} AND `loadStyle` = 'external';")
    for f in sorted(fixes, key=lambda f: f["seg"]["id"]):
        g, (nl, nt) = f["seg"], f["new"]
        stmts.append(
            f"UPDATE `workout_set_segment` SET `loadKg` = {lit(nl)}, `totalKg` = {lit(nt)} WHERE `id` = {lit(g['id'])}"
            f" AND `loadKg` IS {lit(g['loadKg'])} AND `totalKg` IS {lit(g['totalKg'])};"
        )
    return "\n".join(out) + "\n" + "--> statement-breakpoint\n".join(s + "\n" for s in stmts)


if __name__ == "__main__":
    backup = json.load(open(sys.argv[1]))
    fixes, workouts, squat = build(backup)
    open(sys.argv[2], "w").write(sql(fixes, workouts, squat))
    kinds: dict[str, int] = {}
    for f in fixes:
        kinds[f["kind"]] = kinds.get(f["kind"], 0) + 1
    print(kinds, "workouts", len(workouts), "squat", squat)
