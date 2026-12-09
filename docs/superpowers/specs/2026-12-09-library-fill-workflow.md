# Library fill workflow

**Date:** 2026-12-09

How to add exercises to `mobile/src/db/seed/exercises.json` and give them full info (fields and how-to text). It was first run in December 2026 for 254 stretch and mobility exercises from wger and a stretching app's name list, of which 225 were kept. Use it again for any group of library exercises: new imports, or old entries whose info is missing or weak.

The text rules live in [exercise-text-guide.md](2026-12-08-exercise-text-guide.md). This file covers the steps around them.

Every entry has `checked`. `true` means its fields and text are final and need no more work. `false` means it still needs this workflow. Pick the next group from the `checked: false` entries. The app never reads the field; `seedExercises.ts` inserts only the phone's columns.

## 1. Collect names

- **Sources and licences:**
  - free-exercise-db: Unlicense, so text and photos can be reused freely.
  - wger: each exercise has its own `license` field, mostly CC BY-SA. Use its text for facts only. Its photos can be used with a credit, which `photoCredit` in `library.ts` adds.
  - Other apps or sites: names only. Never their text or pictures.
- **wger:** `GET https://wger.de/api/v2/exerciseinfo/?limit=1000&format=json`. English names are in `translations` where `language == 2`. Image licence ids come from `/api/v2/license/`. Only CC BY-SA photos are added, because `licenseUrl` links no other licence.
- **Names on the phone:** with the app screen open, `adb shell uiautomator dump`, then pull the `text="…"` values. Scroll with `adb shell input swipe 720 2400 720 1000 400` and repeat until two dumps in a row are the same. Check the app's filters first; the first run nearly missed most of the list because of a filter.

## 2. Remove duplicates

- Compare every candidate with the library and with each other. Normalise names (lower case, drop punctuation and plural "s", stretches→stretch, triceps→tricep, drop left/right). Then review by hand anything a fuzzy match (`difflib`, cutoff about 0.8) flags.
- Also look for duplicates by meaning, not just name. Search the library by keyword (calf, hamstring, doorway, neck…). Examples from the first run: Air Squats = Bodyweight Squat, Toe Touch = Standing Toe Touches, Camel Pose = Looking At Ceiling.
- Keep one entry for left/right and direction pairs (Left/Right neck stretch → one per-side exercise).
- **Never remove an existing library exercise.** When a new one matches an old one, drop the new one. When two new ones match, keep the better one.
- Keep the skip list with what each skipped name duplicates, so the user can check the judgement calls.

## 3. Add the entries

- Every new entry gets a new id (`uuid4`) and the next `batch` number. The batch is how phones that already have the app receive new exercises (see `seedExercises.ts`). Ids are never reused.
- `source`: `wger:<id>` (several ids joined by commas when merged), the free-exercise-db id, or `null` for names from elsewhere.
- `checked`: `false` until step 7 comes back clean.
- Keep the file's format: `json.dumps(seed, indent=2, ensure_ascii=False) + "\n"`.

## 4. Draft the info

- Split the exercises into groups of about 32 and give each group to its own drafting agent, all running in parallel. Give each agent:
  - its group file: id, name, source and the wger description for facts;
  - the allowed values, taken from the existing library: `kind`, `loadStyle`, `pattern`, `equipment`, `level`, `areas`, `muscles`;
  - the text guide, `exercises.json` (for examples and exact "Learn the X first." names) and `glossary.json`.
- Fields each agent writes:
  - `kind`: `reps` for counted moves, `time` for holds, `duration` for minutes of cardio.
  - `perSide`: true when done one side, then the other.
  - `loadStyle`: `external` only when a weight is held; bands and straps count as bodyweight.
  - `pattern`, `areas`, `muscles`.
  - `equipment`: `none`, `bands`, `other` (wall, chair, doorway, step) and so on.
  - `level`.
  - `warmup: true` only for dynamic warm-up moves.
  - `instructions`, `mistakes`, `benefits`, following the guide.
- Each agent also writes new glossary terms and a list of names it was unsure about, with the version it chose.
- Afterwards, check:
  - every id is present once and every value is allowed;
  - no run of 4+ words matches the wger text;
  - every "Learn the X first." names a real exercise;
  - glossary terms aren't everyday words (the first run dropped "Lunge").

## 5. Coach review

- About 64 exercises per agent, in parallel. The persona: an experienced strength and mobility coach.
- The checks:
  - wrong cues or facts;
  - missing setup or safety (neck, lower back, knees, wrists, falls);
  - wrong fields;
  - contradictions between lines and between sibling exercises (Chair X vs X, a hold vs its dynamic version);
  - "Learn X first" lines that don't name a real easier step;
  - duplicates of the library or of each other.
- Output: findings as `{id, name, field, problem, fix}`, with each fix written as the exact replacement.
- Read every duplicate claim yourself before acting on it. Some were wrong: Hip Bridge Hold is not the library's Bridge hold, which is the calisthenics back bridge. Watch for renames that create a new duplicate. In the first run, a renamed "Horizontal Shoulder Flexion Stretch" turned into a copy of "Straight Arm Wall Stretch".

## 6. Beginner review

- About 56 exercises per agent, in parallel. The persona: someone who has never stretched or trained.
- They flag:
  - steps they can't picture (which way to face, which foot is in front, how to get in or out of position);
  - unexplained words that aren't in the glossary;
  - contradictions;
  - missing "how far" or safety lines.
- Output: findings as `{id, name, field, index, fix}`, with the full replacement line. A new glossary term goes in as `field: "glossary"`.
- Recurring finds:
  - "ribs down", "soft knees", "hips square";
  - "block" (use "thick book");
  - anatomy words: thoracic, IT band, quadruped.

## 7. Apply and check

- Apply line fixes by id and index, add the glossary terms, then check:
  - no broken "Learn the X first." lines;
  - no exercise with empty text;
  - `npx jest` and `npx tsc --noEmit` pass in `mobile/`.
- Then run the coach and beginner reviews again on the changed exercises until they come back clean. The first run did one round of each, and that second pass is still open.
- Once the reviews come back clean, set `checked: true` on the group.
- `library.test.ts` must not assume one batch is always the newest. The Reverse deadlift test now checks only that it has a batch of its own.

## Left open after the first run (225 exercises, batch 8)

Batch 8 is marked `checked: true` anyway (decided 2026-12-09), together with the 105 GORNATION exercises from the text rewrite. Everything else started at `false`. The items below are optional.

- The second coach and beginner pass on the changed exercises.
- Names written as their most common version, still to check against a video:
  - Scorpion
  - Half Moon
  - Wall Hang
  - Head Bridge
  - Wall-Hold Rotation
  - Adductor Dips
  - Gate Openers
  - Reverse Butterfly
  - Toe-to-Wall
- Photos: only 9 of the new exercises have photos (from wger).
