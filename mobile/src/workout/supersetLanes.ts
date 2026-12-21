/**
 * The superset card as lanes (spec: superset lanes): one lane per exercise, each in its own
 * colour, and one "Round n of total" − + line that changes every lane at once.
 */

/** A lane's left line, its letter badge's fill (the line at about 20 %) and the badge's text */
export type LaneColor = { line: string; fill: string; text: string };

const lane = (line: string, text: string): LaneColor => ({ line, fill: `${line}33`, text });

/**
 * A1 blue and A2 purple, as the spec picked; A3 and later take the app's other categorical hues
 * (the icon set's green, orange, pink and yellow), so neighbouring lanes never share a colour.
 */
const LANES: LaneColor[] = [
  lane("#0A84FF", "#64D2FF"),
  lane("#BF5AF2", "#DA8FFF"),
  lane("#30D158", "#A6F0B9"),
  lane("#FF9F0A", "#FFC266"),
  lane("#FF375F", "#FF8FA6"),
  lane("#FFD60A", "#FFF0A0"),
];

/** The colour of the lane at `index` in group order (0 is A1) */
export const laneColor = (index: number) => LANES[index % LANES.length];

/** As many rounds as the member with the most work rows has; warm-up rows aren't a round */
export const roundCount = (members: { rows: number; warmups: number }[]) =>
  Math.max(0, ...members.map(m => m.rows - m.warmups));

/**
 * `current` is the round the next set is in (0 is the first); with nothing left to log the card
 * is on its last round.
 */
export const roundLabel = (current: number | null, total: number) =>
  `Round ${current == null ? total : current + 1} of ${total}`;

type RoundMember = {
  id: string;
  skipped: boolean;
  /** The planned rows for this workout */
  ghostCount: number;
  /** It has a row not logged yet */
  unlogged: boolean;
};

/** Round +: one more planned set for every exercise still in the workout */
export const roundAdds = (members: RoundMember[]) => members.filter(m => !m.skipped).map(m => m.id);

/**
 * Round −: each exercise drops its last unlogged set, planned one set fewer. As the old per
 * exercise − did, an exercise keeps its last planned set and its logged ones, so a member with
 * nothing to take off is left as it is while the others shrink.
 */
export const roundRemovals = (members: RoundMember[]) =>
  members
    .filter(m => !m.skipped && m.unlogged && m.ghostCount > 1)
    .map(m => ({ id: m.id, sets: m.ghostCount - 1 }));
