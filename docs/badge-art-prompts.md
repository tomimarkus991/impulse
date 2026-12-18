# Badge art prompts

Image prompts for the achievement badges (achievements spec, section 6). You generate the images and save them under the file names below. The app works without them: a missing image shows the kind's icon instead.

## How to use

Made in the Gemini chat app. Gemini can't make transparent PNGs, so every image is drawn on flat light-grey and the background is removed afterwards.

1. **Reference sheet** (done): `docs/badge-art/reference.jpg`, the man from the front, side and back. Attach it to every new chat.
2. **One badge:** in the same chat that already drew him well, paste the **badge prompt** below with the `MOVE` line from the tables. If the face drifts, reply in that chat: "The face changed. Make his face match the front view of the reference exactly, keep everything else." Don't start a new chat for a fix.
3. **Cut-out:** `scripts/badge-cutout.py <gemini.jpg> mobile/assets/badges/<artId>.png` removes the grey, drops stray lines that aren't touching the figure, and saves a centred 1024 × 1024 transparent PNG.
4. **Scenes:** 1024 × 1434 PNG, no transparency, saved as `mobile/assets/badges/scenes/<artId>.png`. Only the 7 expert skills need a scene (they use the full-art Mural tier).
5. Don't make Shiny versions or tier versions: the app draws those in code from the same image.

Done: `pull-up`, `push-up`, `dip`, `l-sit`.

## Badge prompt (cut-outs)

> Draw this exact same man again: same face, hair, build, clothes, red wrist tape and drawing style as the reference sheet.
>
> MOVE
>
> Anatomically correct, technically correct form. Full body in frame, centred, small margin, three-quarter side angle with his face visible. Draw only the equipment the move needs, simply and cropped close: no extra poles, uprights or lines. Square image, flat light-grey background, no shadow, no text, no frame.

## Character (for a new reference sheet only)

> Original character illustration for a fitness app's collectible badges. Character reference sheet: the same man shown three times side by side, standing relaxed: front view, side view, back view, same scale. He is a lean, athletic man in his late twenties with a defined but not bulky build, short cropped dark hair, a calm and focused face, a fitted charcoal-grey tank top, black training shorts, red wrist tape, bare feet. Clean bold outlines, flat cel shading with one soft rim light from the upper left, a limited palette of charcoal, warm skin tones and the red wrist tape as the only accent. Flat light-grey background, no text, no logos, no frame.

## Shared style (scenes)

> A full-card background scene for the same collectible badge, portrait 1024 × 1434. The same character as the reference, doing the move in the centre of the lower two thirds. Painterly but clean, same outlines and cel shading as the character, dramatic lighting, rich depth with a clear foreground, middle ground and background so the layers can drift apart slightly. Leave the bottom 15% calm and simple for a name strip. No text, no logos, no border.

## Skill unlocks (cut-outs)

One per skill goal in the seed library. The art id is the exercise name in kebab case. Tier in brackets.

| Art id | Move line |
|---|---|
| `pull-up` (Iron) | Doing a strict pull-up on a straight bar, overhand grip, chin just above the bar, body straight, legs together. |
| `one-handed-hang` (Iron) | Hanging from a bar with one hand, shoulder engaged, body still and straight, free arm relaxed at the side. |
| `dip` (Iron) | At the bottom of a parallel bar dip, elbows at 90°, torso slightly forward, legs straight and together. |
| `push-up` (Grip) | At the bottom of a push-up on the floor, body in one straight line, elbows tucked at 45°. |
| `muscle-up` (Mural) | Mid muscle-up on a straight bar, chest passing over the bar in the transition, wrists turning over. |
| `l-sit-muscle-up` (Gold) | Mid muscle-up on a straight bar while holding the legs straight out in an L at hip height. |
| `one-arm-pull-up` (Gold) | Top of a one-arm pull-up on a bar, chin over the bar, free hand resting on the hip, legs together. |
| `front-lever` (Mural) | Holding a full front lever, seen exactly from the side: the bar runs straight into the picture, so it shows as a short stub; hands over the chest, not over the head; arms locked straight and slanted about 45° toward the feet, pressed down toward the hips; the body close under the bar and perfectly horizontal, head and feet at the same height, face and chest pointing up at the ceiling, shoulders, hips and ankles in one straight line (no bent hips, no arched lower back), legs together, toes pointed. Not a back lever: the chest faces up, not down. |
| `front-lever-raise` (Mural) | Raising from a hang into a front lever on a bar, body straight and rigid at a 45° angle on the way up. |
| `front-lever-pull-up` (Gold) | Doing a pull-up while holding a front lever, body horizontal, bar near the chest. |
| `one-arm-front-lever` (Gold) | Holding a front lever on a bar with one straight arm, body horizontal, free arm along the side. |
| `planche` (Gold) | Holding a full planche on low parallettes, arms straight, body horizontal above the floor, legs together. |
| `assisted-planche-push-up` (Mural) | At the bottom of a planche push-up on parallettes in a straddle planche, chest just above the hands. |
| `freestanding-handstand` (Steel) | Holding a straight freestanding handstand on the floor, body stacked in one line, toes pointed. |
| `one-arm-handstand` (Gold) | Holding a freestanding one-arm handstand on the floor, legs in a slight straddle for balance, free arm out to the side. |
| `freestanding-hspu` (Mural) | At the bottom of a freestanding handstand push-up, head just above the floor, elbows bent, legs straight up. |
| `deep-handstand-push-up` (Gold) | At the bottom of a deep handstand push-up on tall parallettes, head below hand level, legs straight up. |
| `single-arm-push-up` (Steel) | At the bottom of a one-arm push-up, feet wide, free hand behind the back, body straight. |
| `dragon-flag` (Grip) | Holding a dragon flag on a bench, gripping behind the head, body straight and raised at an angle, only the upper back touching. |
| `l-sit` (Steel) | Holding an L-sit on parallettes, arms straight, legs straight out at hip height, toes pointed. |
| `v-sit` (Mural) | Holding a V-sit on parallettes, arms straight, hips pushed up, legs raised high toward the face. |
| `toes-to-bar` (Steel) | Hanging from a bar with toes touching the bar, legs straight, arms straight. |
| `windshield-wiper` (Mural) | Hanging from a bar with straight legs raised to the bar and swung to one side, like a windshield wiper. |
| `pistol-squat` (Gold) | At the bottom of a pistol squat on the floor, one leg straight out in front, arms forward for balance. |
| `reverse-deadlift` (Grip) | Doing a reverse deadlift on gymnastic rings, body at an angle, arms straight, hinging at the hips. |

## Strength tracks (cut-outs)

The rep and hold tracks use the skill art above (`pull-up`, `push-up`, `dip`, `l-sit`, `freestanding-handstand`, `pistol-squat`). The two weighted tracks get their own art, so a +50 kg pull-up doesn't look like a bodyweight one:

| Art id | Move line |
|---|---|
| `pull-up-weighted` | Top of a strict pull-up on a straight bar with a dip belt, a heavy iron plate hanging from a chain between the legs. |
| `dip-weighted` | Bottom of a parallel bar dip with a dip belt, a heavy iron plate hanging from a chain between the legs. |

## Consistency and smart training (cut-outs)

Themed objects, not the character, in the same outline and shading style. Paste this, then the object line (no reference sheet needed):

> Original badge icon object for a fitness app, same clean bold outlines, flat cel shading and soft rim light as the character art, charcoal and warm tones with one red accent. Centred, small margin, flat light-grey background, no text, no logos.

| Art id | Badge | Object line |
|---|---|---|
| `workouts` | Workout counts | A stack of worn training notebooks with a pair of white-taped gymnastic rings resting on top. |
| `no-gap-weeks` | No-gap weeks | A wall calendar page with a row of ticked days and a bright flame rising from the last tick. |
| `balanced-month` | Balanced month | A balance scale held perfectly level, one pan holding a small push-up handle and the other a small pull-up bar. |
| `honest-effort` | Honest effort | A round effort gauge dial from 1 to 10 with the needle near 8, a piece of white wrist tape wrapped around its edge. |
| `deload-taken` | Deload taken | A loaded barbell resting on the floor with two of its plates slid off and leaning against it, a pair of white-taped gymnastic rings hanging slack above. |
| `came-back-steady` | Came back steady | A low wooden step stool with three steps, each a little higher, a small green sprout growing from the top step. |

## Scenes (expert skills only)

Attach the reference sheet, paste the **shared style (scenes)** block, then the line. No cut-out for scenes.

| Art id | Scene line |
|---|---|
| `muscle-up` | On a single outdoor pull-up bar at a seaside calisthenics park at sunrise, the sky orange and gold, the sea behind. |
| `front-lever` | On a bar under a concrete bridge at blue hour, city lights reflecting in a river in the background. |
| `front-lever-raise` | On gymnastic rings hanging from a high wooden beam in an old gym hall, dusty light beams through tall windows. |
| `freestanding-hspu` | On a flat rooftop at night above a neon-lit city, the skyline glowing behind. |
| `assisted-planche-push-up` | On parallettes on a rocky mountain ledge above the clouds, early morning light. |
| `v-sit` | On parallettes on a calm sandy beach at dusk, low sun behind, long soft reflections on wet sand. |
| `windshield-wiper` | On a bar in a misty pine forest, sun rays cutting through the trees. |

## Not needed

- **Goals:** use their exercise's art. A goal on an exercise without art here shows the strength icon.
- **Shiny and tiers:** drawn in code (hue shift, frames, foil, sparks).
- **Custom exercises on a ladder:** show the skill icon until you add art with a new art id.
