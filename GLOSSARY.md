# impulse

A training app for logging calisthenics workouts, planning them from presets and preventing injury.

## UI language

**Ripple**:
A soft circle that grows from the finger and fades when an option is pressed, as on the warmup / main / accessory and band strength pickers.
_Avoid_: touch splash

**Select ring**:
A ring that spreads out from an item and fades when the item becomes selected, as on the service-permission admin's filter chips. Used on brand chips and on exercises selected for a superset.
_Avoid_: ripple, pulse

## Bodyweight and measurements

**Weigh-in**:
One logged bodyweight in kg with its time, from the Progress card's Log weight or the bodyweight step of a measurement session. The latest one is the current weight and prefills a new workout.
_Avoid_: workout bodyweight, weight log

**Measurement session**:
One run of the measure flow: the spots measured with a tape at one time, saved together. Deleting it keeps its weigh-in.
_Avoid_: measurement (for the whole run), check-in

**Pumped**:
A measurement session taken within 24 hours of a finished workout, when muscles still hold extra fluid and measure bigger. Its values are tagged and greyed, and changes are counted only between sessions that are not pumped.
_Avoid_: swollen, post-workout

**Afternoon weigh-in**:
A weigh-in at 12:00 local time or later, when food and water add weight. It is tagged "afternoon" and left out of the 7-day average when the same week has morning weigh-ins.
_Avoid_: evening weight, late weigh-in

**7-day average**:
The mean of the weigh-ins in the last 7 local days, mornings only when there are any, shown once there are at least 3. Its change against the 7 days before is the weekly change.
_Avoid_: moving average, trend weight

**Side gap**:
The difference between the left and right value of a sided spot. When the last two non-pumped sessions both show a gap of 1.0 cm or more with the same side bigger, a Watch out warning names the smaller side.
_Avoid_: imbalance, asymmetry
