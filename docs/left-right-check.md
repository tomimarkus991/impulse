# Left and right side check

Done 2026-12-18 for roadmap spec 19 (`docs/superpowers/specs/2026-12-18-left-right-check-design.md`).

Rule: an exercise is **per-side** when all reps (or the whole hold) are done on one side, then all on the other. Alternating moves, where the sides switch within one set, and two-sided moves are not.

Haiku agents checked all 1,187 library exercises in groups of 60 and flagged 119 (93 to per-side, 26 away from it). A Sonnet reviewer checked every flag and dropped 4: Shoulder press and Bicep curl (no instructions, so a dumbbell press or curl could be done either way), Alternate Leg Diagonal Bound (the instructions repeat the sequence on the other leg) and Split Squats (the instructions say both "reverse legs" and "5-10 times on each leg").

The 115 kept changes are below. `exercises.json` has the new values, and migration `0066_left_right_check.sql` changes them on phones where the exercise still has the old library value.

## Now per-side (93)

| Exercise | Reason | Reviewer note |
|---|---|---|
| 90/90 Hamstring | Each leg is held and reps are done on one leg, then the other (switch to the other leg). | Instructions: 10-20 reps on one leg, then switch to the other leg |
| Adductor | Foam roll is done on one leg, then repeated with the other leg. | Instructions: foam roll one inner thigh, then repeat with the other leg |
| Advanced Kettlebell Windmill | Single-arm exercise; the non-working arm is held behind the back. | Single-arm windmill: one kettlebell overhead, other arm behind the back |
| All Fours Quad Stretch | Stretch held on one side, then switch sides. | Instructions: hold the quad stretch 10-20 seconds, then switch sides |
| Ankle Circles | Right leg completes all reps, then the left leg. | Instructions: circles with the right foot, then repeat with the left leg |
| Ankle On The Knee | Hold on one side, then switch sides. | Instructions: hold ankle-on-knee stretch, then switch sides |
| Anterior Tibialis-SMR | Rolls one shin, then repeats on the other leg. | Instructions: roll one shin, then repeat on the other leg |
| Band Hip Adductions | Right leg is worked, then switch sides. | Instructions: all reps with one leg raised to the side, then switch sides |
| Bent Over Low-Pulley Side Lateral | All reps with the right arm, then repeat the movement with the other arm | Instructions: all reps with the right arm, then the other arm |
| Brachialis-SMR | Stretch held on one side, then switch sides | Instructions: hold roller on one upper arm 10-30 seconds, then switch sides |
| Cable Hip Adduction | All reps with one leg, then repeat the same movement with the opposite leg | Instructions: reps with one cuffed leg, then repeat with the opposite leg |
| Cable Internal Rotation | All reps with one arm, then repeat the movement with the next arm | Instructions: reps with one arm, then repeat with the next arm |
| Cable Judo Flip | Full set on one side, then reposition and repeat on the opposite side | Instructions: repeat until failure on one side, then reposition for the other side |
| Cable Russian Twists | Instructions repeat the full set on one side, then reposition and repeat on the opposite side. | Instructions: repeat to failure on one side, then reposition for the other side |
| Calf Stretch Hands Against Wall | Stretch is held on one side, then the sides are switched. | Instructions: hold the calf stretch 10-20 seconds, then switch sides |
| Calves-SMR | Foam-roll one leg for the full time, then repeat for the other leg. | Foam rolling one lower leg at a time, other leg crossed over or supporting |
| Chair Leg Extended Stretch | Stretch is done with one leg, then repeated for the other leg. | Instructions: raise and move one leg out and back, then repeat for the other leg |
| Chair Lower Back Stretch | Hold the stretch to one side for 10 seconds, then repeat for the other side. | Instructions: hold side bend 10 seconds, then repeat for the other side |
| Chest Stretch on Stability Ball | Hold the stretch with one arm, then repeat with the other arm. | Instructions: hold with one arm on the ball, then repeat with the other arm |
| Concentration Curls | Complete all reps with the right arm, then repeat the movement with the left arm. | Instructions: all reps with the right arm, then repeat with the left arm |
| Dancer's Stretch | Stretch is held on the right side, then the instructions say to switch sides. | Instructions: hold the twist 10-20 seconds, then switch sides |
| Decline Oblique Crunch | All reps on the right side, then switch to the left side after the set. | Instructions: one full set on the right, then switch to the left side |
| Elbow to Knee | Full set of reps on one side, then the instructions say to switch sides. | Instructions: all reps for one elbow-to-knee side before switching sides |
| External Rotation | One-arm dumbbell move; all reps on one arm, then switch to the other arm | Instructions: all reps with one arm, then switch to the other arm |
| External Rotation with Cable | Single-arm cable move described for one hand only; done one arm at a time | Single-arm cable rotation with the right hand and left side to the cable |
| Foot-SMR | Foot roll held per foot; hold then switch feet | Instructions: roll one foot 10-30 seconds, then switch feet |
| Front Cable Raise | Single-arm cable raise; finish all reps on one arm, then switch arms | Instructions: all reps with the left arm, then switch arms |
| Front Leg Raises | Single-leg swing; repeat 5-10 times then switch legs | Instructions: 5-10 leg swings on one leg, then switch legs |
| Hamstring Stretch | Stretch held on one leg, then repeated with the other leg | Instructions: hold with one leg raised, then repeat with the other leg |
| Hamstring-SMR | Foam roll on one leg, then repeat for the other leg | Instructions: roll one leg, then repeat for the other leg |
| Hip Circles (prone) | One knee lifted and circled; repeated on the other side | Instructions: circles with one knee, then repeat on the other side |
| Hip Extension with Bands | Band on one ankle, single-leg move; done one leg at a time | Band on one ankle; single-leg extension done one leg at a time |
| Hip Flexion with Band | Band on one ankle, single-leg move; done one leg at a time | Band on one ankle; single-leg knee raise done one leg at a time |
| Iliotibial Tract-SMR | Foam roll one leg, then repeat with the opposite leg | Instructions: roll the bottom leg from hip to knee, one side at a time |
| Intermediate Groin Stretch | Stretch held on one side, then repeated on the other | Instructions: hold with one foot looped, then repeat on the other side |
| Intermediate Hip Flexor and Quad Stretch | Stretch held on one leg, then repeated on the other leg | Instructions: hold with one foot looped, then repeat on the other leg |
| Isometric Neck Exercise - Sides | Isometric hold pushing left side, then repeated for the right side | Instructions: hold the left-side push, rest, then repeat on the right |
| IT Band and Glute Stretch | Stretch held on one leg, then repeated on the other side | Instructions: hold with one foot looped, then repeat on the other side |
| Kettlebell Seated Press | Single kettlebell pressed one arm at a time | Single kettlebell cleaned and pressed with one arm at a time |
| Kettlebell Turkish Get-Up (Squat style) | Single-arm Turkish get-up, same as the lunge-style variant already marked per-side | Single kettlebell get-up done to one side at a time |
| Kettlebell Windmill | Single-arm overhead windmill, leans to one side per set | Single kettlebell windmill over one side, turned out from that arm |
| Knee Across The Body | Lower-back stretch with the knee across, then switch sides | Instructions: hold the knee-across stretch, then switch sides |
| Kneeling Hip Flexor | Hip flexor stretch is held on the right side, then repeated on the other side. | Instructions: hold 15 seconds, then repeat for the other side |
| Latissimus Dorsi-SMR | Lat SMR is held on one side, then the sides are switched. | Instructions: hold on one lat 10-30 seconds, then switch sides |
| Leg Lift | Leg lift works one leg, then the instructions repeat the movement with the opposite leg. | Standing leg lift behind with one leg while the other leg stays straight |
| Leg-Over Floor Press | One-arm kettlebell press with a working side and a non-working side. | Single kettlebell, working-side leg crossed over; one arm presses at a time |
| Leg-Up Hamstring Stretch | Hamstring stretch is done on one leg, then the sides are switched. | Instructions: stretch one raised leg, then switch sides |
| Lower Back-SMR | Lower back SMR rolls one side, then repeats on the other side. | Instructions: roll one side of the lower back, then repeat on the other side |
| Lying Crossover | Lying crossover stretches one leg, then repeats with the other side. | Instructions: partner-resisted stretch on one crossed leg at a time |
| Lying Hamstring | Lying hamstring stretch is done on one leg, then the sides are switched. | Instructions: partner holds one raised leg for 10-20 seconds, one leg at a time |
| Lying Prone Quadriceps | Prone quad stretch is held on one leg, then the sides are switched. | Instructions: partner holds one flexed leg for 10-20 seconds, one leg at a time |
| Middle Back Stretch | Middle Back Stretch is held one twist direction, then the other side; instructions say 'twist to the other side'. | Instructions: hold a twist to one side, then twist to the other side |
| On Your Side Quad Stretch | On Your Side Quad Stretch is held per leg; instructions say 'Switch sides'. | Instructions: hold the left foot lying on the right side, then switch sides |
| On-Your-Back Quad Stretch | On-Your-Back Quad Stretch is held per leg; instructions say 'Switch sides'. | Instructions: hold one foot behind you, then switch sides |
| One Half Locust | One Half Locust is held one leg/side at a time; instructions say 'Switch sides'. | Instructions: hold one foot in the opposite-side hand, then switch sides |
| One Handed Hang | One Handed Hang is done one hand at a time; instructions say to do the other hand after. | Instructions: hang from one hand, then do the same on the other hand |
| One Knee To Chest | One Knee To Chest is a stretch held per leg; instructions say 'Switch sides'. | Instructions: pull one knee to the chest, then switch sides |
| Overhead Lat | Overhead Lat stretch is held per arm; instructions say 'switch sides'. | Instructions: partner-resisted stretch with one raised arm at a time |
| Overhead Triceps | Overhead Triceps stretches one arm for a hold, then switches sides. | Instructions: partner-resisted stretch with one raised arm at a time |
| Pallof Press | Pallof Press is done facing one direction, then repeated facing the other way; each side is a separate block. | Instructions: finish the set facing one way, then repeat facing the other way |
| Pallof Press With Rotation | Pallof Press With Rotation is repeated to failure on one side, then reposition and repeat on the opposite side. | Instructions: repeat to failure on one side, then the opposite side |
| Peroneals Stretch | Peroneals Stretch is a one-foot hold, then switch sides. | Instructions: hold with one foot looped, then switch sides |
| Peroneals-SMR | Peroneals-SMR rolls one leg, then repeats on the other leg. | Instructions: roll one outer lower leg, then repeat on the other side |
| Piriformis-SMR | Piriformis-SMR is held on the crossed-leg side, then switch sides. | Instructions: hold with one leg crossed over the knee, then switch sides |
| Plate pinch | Instructions say to hold the plate pinch, then switch arms and repeat, which is a one-arm-at-a-time hold. | Instructions: hold the plate pinch, then switch arms and repeat |
| Posterior Tibialis Stretch | Posterior Tibialis Stretch is a one-foot hold, then switch sides. | Instructions: hold with one foot looped, then switch sides |
| Quad Stretch | Quad Stretch is a one-leg hold, then switch sides. | Instructions: hold with the top foot looped, then switch sides |
| Quadriceps-SMR | Quadriceps-SMR rolls one leg, then switch sides. | Instructions: roll one quad at a time with the other leg off the roller |
| Rear Leg Raises | Rear Leg Raises does 5-10 reps with one leg, then switches sides. | Instructions: 5-10 reps on one leg, then switch sides |
| Seated Calf Stretch | Held one leg then switches sides ("then switch sides"). | Instructions: hold with one leg straight, then switch sides |
| Seated Floor Hamstring Stretch | Held one side, then "repeat for your other side". | Instructions: hold 15 seconds with one leg extended, then the other side |
| Seated Hamstring and Calf Stretch | Pulls one foot, then "repeat with the other leg". | Instructions: hold with one foot looped, then repeat with the other leg |
| Seated Overhead Stretch | Stretch held to one side, then "switch sides". | Instructions: hold inclined to one side, then switch sides |
| Side Lying Groin Stretch | Starts on right side, then "Switch sides" to the left. | Instructions: hold lying on one side, then switch sides |
| Side Wrist Pull | Stretch is held on one side, then the instructions say 'Switch sides' (Side Wrist Pull, instructions line 49). | Instructions: hold the cross-body arm pull, then switch sides |
| Side-Lying Floor Stretch | Lying-side stretch of one side, then "Switch sides". | Instructions: hold on the left side lying, then switch sides |
| Spinal Stretch | Seated twist is held to one side, then the instructions say 'repeat for your other side' (instructions line 794). | Instructions: twist reaching to one side, then repeat for the other side |
| Standing Cable Lift | Repeat to failure on one side, then reposition and repeat on the opposite side | Instructions: repeat to failure on one side, then reposition for the other side |
| Standing Cable Wood Chop | Repeat to failure on one side, then reposition and repeat on the opposite side | Instructions: repeat to failure on one side, then reposition for the other side |
| Standing Concentration Curl | One-arm curl done with a single working hand, so each side is its own set | Dumbbell held in the working hand only; single-arm curl |
| Standing Elevated Quad Stretch | Stretch held with one leg back, then Switch sides | Instructions: one foot on the step, then switch sides |
| Standing Gastrocnemius Calf Stretch | Unilateral calf stretch described for one leg; done per leg | Instructions: one heel on the step stretching one calf at a time |
| Standing Hamstring and Calf Stretch | Stretch held on one foot, then Repeat with the other foot | Instructions: hold with one foot forward, then repeat with the other foot |
| Standing Hip Circles | Performed standing on one leg, then repeat on the other side | Instructions: circles standing on one leg, then repeat on the other side |
| Standing Hip Flexors | Hip flexor stretch on one side, then Switch sides | Instructions: hold with one foot forward, then switch sides |
| Standing Lateral Stretch | Lateral stretch to one side, then Switch sides | Instructions: hold leaning over one side, then switch sides |
| Standing Leg Curl | Curls one leg, then performs the same exercise for the left leg | Instructions: curl the right leg, then perform the same for the left leg |
| Standing Low-Pulley Deltoid Raise | Single-arm raise on the cable, then Switch arms and repeat | Instructions: all reps with one arm, then switch arms |
| Standing Soleus And Achilles Stretch | Stretch with one foot forward, then Switch sides | Instructions: hold with one foot forward, then switch sides |
| Tricep Side Stretch | Stretch held on one arm, then repeated for the other arm ("Then repeat for your other arm"). | Instructions: stretch one arm across the body, then repeat for the other arm |
| Triceps Stretch | Stretch held on one side, then switch sides ("hold for 10 to 20 seconds, then switch sides"). | Instructions: hold one arm behind the head 10-20 seconds, then switch sides |
| Weighted Ball Side Bend | All reps on the left side, then "Switch sides and repeat the exercise". | Instructions: all reps lying on one side, then switch sides |
| World's Greatest Stretch | Stretch sequence done on one side, then "repeat the entire sequence for the other side". | Instructions: complete the whole sequence on one side, then the other side |

## No longer per-side (22)

| Exercise | Reason | Reviewer note |
|---|---|---|
| Alternate Heel Touchers | Sides alternate within each rep (right heel, then left heel). | Name and instructions: right and left heel touches alternate within each rep |
| Alternating Cable Shoulder Press | Press alternates arms within the set. | Instructions: presses alternate sides within the set |
| Alternating Deltoid Raise | Raises alternate front and side within the set; alternating move. | Instructions: both dumbbells move, alternating front and side raises each rep |
| Alternating Floor Press | Presses alternate between the two arms within the set. | Instructions: lower one kettlebell, then repeat on the opposite side each rep |
| Alternating Hang Clean | Cleans alternate between the two kettlebells within the set. | Instructions: clean one kettlebell, then the alternate one each rep |
| Alternating Kettlebell Press | Presses alternate arms, the other arm is pressed next. | Instructions: press one, then immediately press with the other arm |
| Alternating Kettlebell Row | Rows alternate arms within the set. | Name Alternating; instructions switch to the other arm each rep |
| Alternating Renegade Row | Rows alternate hands within the set. | Name Alternating; instructions row one arm then the opposite hand each rep |
| Archer dip | Instructions say switch sides each rep, so sides alternate within a set rather than one side at a time | Instructions: lower to one side, then switch sides each rep |
| Australian ring side raise | Bilateral movement: both rings move out and back together with both arms | Instructions: both arms move the rings out together; bilateral |
| Barbell Walking Lunge | Walking lunge alternates legs step by step within the set, not one side at a time | Walking lunge: legs alternate step by step within the set |
| Bodyweight Walking Lunge | Walking lunge alternates legs step by step within the set, not one side at a time | Walking lunge: legs alternate step by step within the set |
| Commando pull-up | Alternates sides each rep (instructions: pull toward the opposite side, alternating each rep), so sides switch within a set | Instructions: pull toward alternating sides each rep, so sides alternate in a set |
| Crossover Reverse Lunge | Instructions say the sides continue in an alternating fashion, so it is not per-side. | Instructions: rear lunge switches sides each rep, continuing in an alternating fashion |
| Double Kettlebell Alternating Hang Clean | Alternating clean: the sides switch within one set, so it is not per-side. | Name Alternating; kettlebells swap up and down each rep |
| Kneeling Cable Crunch With Alternating Oblique Twists | Elbows alternate to opposite knee within one set, which is alternating, not per-side | Name Alternating; elbow-to-knee twists alternate within the set |
| Lunge Pass Through | Lunge pass-through alternates legs within the set, so it is not per-side. | Instructions: lunge alternating legs within the set |
| Lunge Sprint | Lunge sprint reverses leg position on every jump, so the sides alternate within the set. | Instructions: jump and reverse leg positions each rep, so legs alternate |
| See-Saw Press (Alternating Side Press) | Arms alternate side to side within the set, so it is alternating, not per-side. | Name Alternating; presses switch left and right within the set |
| Side to Side Box Shuffle | Sides alternate on every jump across the box with 'continue shuffling back and forth' (instructions lines 60-61), so it is alternating, not per-side. | Instructions: shuffle back and forth across the box, sides alternate within the set |
| Single-Arm Cable Crossover | Right then left arm within one set with 'Continue alternating back and forth for the prescribed number of repetitions' (instructions line 75). | Instructions: arms extend left and right alternately within the set |
| Standing Alternating Dumbbell Press | Alternating press: the arms switch within one set, not one side at a time | Name Alternating; instructions press one arm then the opposite side each rep |

## Third pass (2026-12-21)

Three Sonnet agents rechecked the 887 exercises still marked two-sided. The user decided one exception to the rule: a warm-up or mobility drill where alternating is only one way to do it goes one side, then the other, so it is per-side, and its instructions now say "Do all reps on one leg, then switch". Knee Hugs came first (migration `0070_knee_hugs_per_side.sql`); the rest are in `0071_left_right_third_pass.sql`.

Missed under the rule (9): Runner's Stretch, Side Neck Stretch, Seated Glute, Side Leg Raises, Platform Hamstring Slides, Prone Manual Hamstring, Oblique Crunches - On The Floor, Sledgehammer Swings, Shotgun Row.

Drills now done one side at a time (9, instructions reworded): Controlled Butt Kicks, Dynamic Quad Stretch, Gate Openers, Hamstring Scoops, Dynamic Side Bend, Chair Neck Side Tilts, All-Fours Side Bend, Windmills, Scorpion.

Left two-sided as borderline: Glute Kickback, Front Dumbbell Raise, Bird Dogs, Side Lunges, Iron Crosses (stretch), Mixed Grip Chin, Jefferson Squats, Commando pull-up, Single-Arm Cable Crossover, Side Jackknife (no instructions).
