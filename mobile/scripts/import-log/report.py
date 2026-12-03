"""The import report: what went in, what was left out, and what to check."""

from __future__ import annotations

import collections
from pathlib import Path


def write_report(path: Path, job, map_rows: list[dict]) -> None:
    o, r = job.out, job.report
    lines: list[str] = ["# Workout log import", ""]
    workouts = o["workouts"]
    dates = sorted(w["startedAt"][:10] for w in workouts)
    lines += [
        f"- **{len(workouts)} workouts** from {dates[0] if dates else '-'} to {dates[-1] if dates else '-'}",
        f"- {len(o['workoutExercises'])} exercises in them, {len(o['workoutSets'])} sets",
        f"- {len(workouts) - len(r['new events'])} linked to an event already in the calendar, "
        f"{len(r['new events'])} with a new event",
        f"- {len(r['events for days without a workout'])} new events for rest, sick and physio days "
        "that weren't in the calendar",
        f"- {len(o['exercises'])} new exercises, {len(o['equipment'])} new bands",
        "",
    ]

    actions = collections.Counter(m["action"] for m in map_rows)
    lines += [
        "## Exercise names",
        "",
        f"{actions['use']} matched exactly, **{actions['check']} guessed (check these)**, "
        f"{actions['new']} new, {actions['section']} section rows. "
        "Edit `exercise-map.csv` and run the import again.",
        "",
        "| Log name | Times | Guess | Score |",
        "|---|---|---|---|",
    ]
    lines += [f"| {m['log_name']} | {m['times']} | {m['library_name']} | {m['score']} |"
              for m in map_rows if m["action"] == "check"]
    lines += ["", "New exercises:", ""]
    lines += [f"- {m['new_name']} ({m['new_kind']}, {m['new_pattern']}) ×{m['times']}"
              for m in map_rows if m["action"] == "new"]

    lines += ["", "## Bands", ""]
    used = {b["id"]: b for b in job.bands.values()}
    lines += [f"- {b['name']}: {b['strength']}"
              + (f", {b['assistKg']:g}–{b['assistKgMax']:g} kg" if b.get("assistKg") is not None else "")
              + ("" if b in o["equipment"] else " (already in the app)") for b in used.values()]

    lines += ["", "## Bodyweight", ""]
    written, guessed = len(r["bodyweight written"]), len(r["bodyweight estimated"])
    lines.append(f"{written} workouts have the bodyweight written in the log. {guessed} are estimated "
                 f"on a line between the nearest weigh-ins ({len(job.weighins)} from the scale export, "
                 "# Gains and the log). Days before the first weigh-in use the first one.")
    no_end = sum(1 for w in workouts if not w["finishedAt"])
    lines += ["", f"{no_end} workouts have no duration in the log, so they have no finish time."]

    def day_line(day):
        return f"{day.date} {day.title} (line {day.line})"

    lines += ["", "## Left out", ""]
    lines += [f"- Crossed out (not done): {day_line(d)}" for d in r["struck days"]]
    lines += [f"- Already logged in the app: {day_line(d)}" for d in r["already logged in the app"]]
    lines += [f"- Row with no exercise: {day_line(d)}: {row.name} (line {row.line})"
              for d, row in r["rows left out"]]
    lines += [f"- Skipped in the name map: {day_line(d)}: {row.name} (line {row.line})"
              for d, row in r["rows skipped by the map"]]

    lines += ["", "## New events", ""]
    lines += [f"- {e['title']} on {d.date}" for d, e in r["new events"]]
    lines += [f"- {e['title']} on {d.date} (no workout)" for d, e in r["events for days without a workout"]]

    lines += ["", "## Cells not fully read",
              "", "The whole cell is in the exercise's note either way.", ""]
    lines += [f"- {d.date} line {row.line} {row.name}: {'; '.join(issues)}"
              for d, row, issues in r["cells not fully read"]]

    path.write_text("\n".join(lines) + "\n")
