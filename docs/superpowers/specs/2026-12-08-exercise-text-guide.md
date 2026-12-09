# Exercise text guide

**Date:** 2026-12-08

How to write and review an exercise's how-to text (`instructions`, `mistakes`, `benefits`) in `mobile/src/db/seed/exercises.json`. It is distilled from the December 2026 rewrite of the 107 exercises that GORNATION also covers, and from two beginner reviews of that rewrite. Roadmap item 14 applies it to the rest of the library.

## Sources

- Read several sources for the facts: GORNATION's exercise pages, wger.de, free-exercise-db, coaching videos and books. A fact checked in two places beats one.
- **Write every line in our own words.** No sentence or run of 4+ words may match a source, except free-exercise-db, which is public domain (Unlicense). The rewrite checked for 4-word overlaps against the source text, and that check stays part of the review.
- When the sources disagree or say nothing (where a band is tied, which way you face), pick the usual setup, and mark it unverified in the review so the user can check it against a video.

## Shape of each section

- **Instructions:** 3–6 steps in order. Setup first, then the movement, then the way back. Each step is one or two short sentences.
- **Mistakes:** 3–5 lines, written as "X instead of Y" where the right way isn't obvious.
- **Benefits:** 2–4 short lines. Every exercise gets some, legs and core included.
- **Prerequisite:** a skill that needs an easier move first opens with one line, "Learn the X first.". X must be the exact name of a library exercise. Search `exercises.json` for it; a made-up name sends people nowhere.
- Shorter than the sources. People read short text.

## Beginner rules

Write for someone who has never seen the move. The review checks each of these:

1. **Setup is complete.** Say what to use and how to set it up: bar height, where a band is tied (across the dip bars, over the pull-up bar), what rests on the bench (the top of the back foot), what to hold for balance.
2. **Getting into position is described.** How do you get upside down, onto the bar, into the hang? "From the lever…" right after "hang" skips a step.
3. **Body direction is stated:** face up or face down, toes forward or to the side.
4. **Safety where a fall is possible:** a mat underneath, a hand on the support, step down if you wobble.
5. **No contradictions.** A step and a mistake must not disagree (elbows tucked vs "bending the elbows a lot"; swing hard vs don't swing). Sibling exercises must agree too: the two Victorians describe the same hold.
6. **Plain words over gym talk.** Say "engage your core", not "belly tight" or "braced". Rewrite vague phrases into what the body does:

   | Vague | Plain |
   |---|---|
   | shoulders active / elevated / set | shoulders pulled down, away from your ears |
   | pushing tall through the shoulders | push the floor away so your shoulders reach up by your ears |
   | press the bar down with your lats | pull the bar down toward your hips with straight arms |
   | hip drive | drive the hips up |
   | dropping / wasting the negative | dropping down fast instead of lowering slowly |
   | re-establishing the lever | before you're level and still again |
   | scapular position | keeping the shoulders pulled down |

7. **Real terms go in the glossary.** Words with no plain replacement (false grip, hollow body, parallettes, straddle, kipping) stay, and the app underlines them so a tap explains them. Every such word must have an entry in `mobile/src/db/seed/glossary.json`:
   - a one or two sentence definition a beginner understands;
   - `variants` for the other spellings (protracted, protraction);
   - `exercise` set to a library exercise's id when one teaches it.

   Leave out everyday verbs that are sometimes jargon ("tuck the chin" vs a tuck hold). Match only the specific phrase ("advanced tuck", "tuck hold").

## Review steps

For a whole batch (collecting names, removing duplicates, filling fields, parallel agents), follow [library-fill-workflow.md](2026-12-09-library-fill-workflow.md).

1. **Draft:** an agent writes the text from the sources, following this guide.
2. **Coach review:** an agent checks every exercise for missing setup or safety, wrong or unclear lines, and leftover source wording.
3. **Beginner review:** an agent reads it as a beginner and lists what it can't picture, unexplained words, contradictions and prerequisites that don't exist. Fix, then repeat until it's clean.
4. **User review:** publish a comparison artifact (sources on the left, ours on the right, glossary words tappable) as a new artifact. Never overwrite one the user is reading.
5. **Apply:** write the approved text into `exercises.json` and add new glossary terms. Check that every "Learn X first" names a real exercise, and run the tests.
