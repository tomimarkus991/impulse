import { format } from "date-fns";
import type { Pattern } from "../../db/types";
import { CAUSE_LABEL, type Cause } from "../bodyLog";
import { PATTERN_LABEL } from "../labels";
import type { Watched } from "./index";
import type { PastTimes } from "./pastTimes";
import type { PainSpot } from "../setTags";
import { spotLabel } from "./pain";
import { easeSpotPct } from "./easeSpot";
import { fromYmd } from "./history";
import { onDay } from "./planDays";
import { firstSentence } from "./startCards";
import { EASE_STEPS, type Rule } from "./types";

/** The part of a reason before " over your last 3 …": "3 → 4 → 6", "Tired, Wrecked, Tired" */
const lead = (reason: string) => reason.split(" over ")[0];

/** "Back after being sick": the sick or injured day a short break had in it, else null */
export const illBreak = (w: Pick<Watched, "rule" | "title">): "sick" | "injured" | null =>
  w.rule === "rampUp"
    ? ((/being (sick|injured)$/.exec(w.title)?.[1] as "sick" | "injured" | undefined) ?? null)
    : null;

/** The warning page's headline, in the severity colour (spec 1.2) */
export const headline = (w: Watched): string => {
  switch (w.rule) {
    case "volume":
      return `Up ${w.level}% this week`;
    case "pain":
      return w.title.endsWith("rising") ? `Pain rising: ${lead(w.reason)}` : `Pain at ${w.level}`;
    case "rampUp": {
      const ill = illBreak(w);
      return ill
        ? `${ill[0].toUpperCase()}${ill.slice(1)} since your last workout`
        : `${w.level} days off`;
    }
    case "droppedOut":
      return `Last done ${w.level} days ago`;
    case "deload":
      return `${w.level} weeks without a lighter week`;
    case "empty":
      return w.reason.includes(" over ") ? lead(w.reason) : `${w.level} low workouts in a row`;
    case "massage":
    case "sideGap":
      return w.title;
  }
};

/**
 * The top card's sentence with the user's numbers, without what the headline above it already says:
 * "Last done 24 days ago, 6× in the 8 weeks before" under "Last done 24 days ago" →
 * "Done 6× in the 8 weeks before"
 */
export const numbers = (w: Watched): string => {
  const head = `${headline(w)}, `;
  if (!w.reason.startsWith(head)) return w.reason;
  const rest = w.reason.slice(head.length);
  return w.rule === "droppedOut" ? `Done ${rest}` : `${rest[0].toUpperCase()}${rest.slice(1)}`;
};

const WHY: Record<Rule, string> = {
  volume:
    "A jump over 30% in one week gives tendons little time to adapt. Spread the extra sets over the next weeks instead.",
  pain: "Pain that climbs each session usually means the spot is getting more load than it recovers from. Skipping what loads it for a few sessions lets it settle.",
  rampUp:
    "After time off, tendons and joints lose load tolerance faster than muscles lose strength. Coming back over 3 workouts gives them time.",
  droppedOut: "Exercises that drop out of the plan rarely come back on their own.",
  deload: "A lighter week every 4–6 weeks lets joints and tendons catch up with your muscles.",
  empty:
    "Three hard or flat workouts in a row is a sign recovery is behind. A lighter day helps it catch up.",
  massage:
    "A deep or hard massage leaves muscles tender for a day, much like a hard workout. Loading them again right away makes a strain more likely.",
  // Spec 8 §3.6: no claim of an injury risk
  sideGap:
    "One reading can be off from where the tape sat. The same gap in two sessions is more likely to be real.",
};

/** A pain warning from one high score rather than a climb */
const HIGH_PAIN =
  "A score of 6 or more means the spot hurts more than training should. Skipping what loads it for a few sessions lets it settle.";

/** A high score from days ago with nothing still there: eased back in, not skipped (spec 2.5) */
const EASE_PAIN =
  "A score of 6 or more means the spot hurts more than training should. Easier versions of what loads it, back to full over 3 workouts, let it get strong again without flaring up.";

/** An amber pain warning: a spot still sore, or one that hurt in the last months */
const SORE_PAIN =
  "A spot that is still sore heals slower under heavy load. Go lighter on what loads it, or skip it today.";
const OLD_PAIN =
  "A spot that hurt in the last few months gets hurt again more easily. Warm it up well and go lighter on what loads it.";

/** Why the warning matters (spec 1.2) */
export const why = (w: Watched): string => {
  if (w.rule !== "pain") return WHY[w.rule];
  if (w.severity === "amber") return w.startOnly ? OLD_PAIN : SORE_PAIN;
  if (w.title.endsWith("rising")) return WHY.pain;
  return w.painFix === "easeSpot" ? EASE_PAIN : HIGH_PAIN;
};

const sets = (n: number) => `${n} ${n === 1 ? "set" : "sets"}`;

/** "Shrug", "Shrug and Row", "Shrug, Row and Face pull" */
const listNames = (names: string[]) =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/**
 * A workout-start card's short explanation: why's first sentence, or for a massage the exercises
 * of this workout that load its areas ("Shrug and Row load these areas. Give them a day.")
 */
export const cardWhy = (w: Watched, names: Map<string, string>): string => {
  if (w.rule === "massage" && w.fix?.kind === "skip") {
    const list = w.fix.exerciseIds.flatMap(id => names.get(id) ?? []);
    if (list.length)
      return `${listNames(list)} ${list.length === 1 ? "loads" : "load"} these areas. Give them a day.`;
  }
  return firstSentence(why(w));
};

/**
 * The blue fix button; null when the warning has no fix. `here` is a workout-start card: the fix
 * lands on this workout. `day` names the planned day it would land on ("Tuesday", planDays).
 */
export const fixLabel = (
  w: Watched,
  names: Map<string, string>,
  here = false,
  day: string | null = null
): string | null => {
  const fix = w.fix;
  if (!fix) return null;
  const when = here ? "this" : "next";
  const on = !here && day ? onDay(day) : null;
  const at = on ?? `${when} workout`;
  switch (fix.kind) {
    case "cap": {
      const label = (PATTERN_LABEL[fix.pattern as Pattern] ?? fix.pattern).toLowerCase();
      // The rule fires above 130% of the average and caps at 110%, so the week is usually over
      // already: the workout then keeps 1 set per exercise (spec 2.1)
      const target = on ? `${label} ${on}` : `${when} ${label} day`;
      return fix.maxSets > 0
        ? `Cap ${target} at ${sets(fix.maxSets)}`
        : `Cut ${target} to 1 set per exercise`;
    }
    case "skip":
      // A massage's areas are many; its card names the exercises above the button
      if (w.rule === "massage") return `Skip them ${at}`;
      return `Skip ${spotLabel({ ...fix.spot, side: null } as PainSpot)} exercises ${at}`;
    case "easeIn":
      return `Ease in ${at}`;
    case "easeSpot":
      return `Ease ${spotLabel({ ...fix.spot, side: null } as PainSpot)} exercises back in ${at}`;
    case "addBack": {
      const name = names.get(fix.exerciseId);
      const to = on ?? `to ${when} workout`;
      return name ? `Add ${name} ${to}` : `Add ${to}`;
    }
    case "deload":
      return "Make this a lighter week";
    case "lighter":
      return on ? `Go lighter ${on}` : `Make ${when} workout lighter`;
  }
};

/** The grey keep button on a workout-start card (spec 1.3) */
export const keepLabel = (w: Watched): string =>
  w.rule === "pain"
    ? // Its chips pick what to fix: Keep leaves all of them
      "Keep all"
    : w.rule === "droppedOut" || w.rule === "massage"
      ? "Keep"
      : "Train as planned";

const INSTEAD: Record<Rule, string> = {
  volume: "Cap sets instead",
  pain: "Skip them instead",
  rampUp: "Ease in instead",
  droppedOut: "Add it instead",
  deload: "Lighter week instead",
  empty: "Go lighter instead",
  massage: "Skip them instead",
  // No fix, so the override sheet never opens for it
  sideGap: "Dismiss instead",
};

/** The override sheet's blue button (spec 1.5) */
export const insteadLabel = (w: Watched): string =>
  w.fix?.kind === "easeSpot" ? "Ease back in instead" : INSTEAD[w.rule];

/** A pain skip card's second grey button, above Keep (spec 2.5) */
export const EASE_INSTEAD = "Ease them back in instead";

/**
 * Under a pain card's title, where its score came from (spec 1.3): the exercises it hurt on
 * ("on Shoulder shrug, Dip"), or the body log still there ("Slept wrong · still there since
 * 12 Dec"); null when neither is known
 */
export const painSource = (w: Watched, names: Map<string, string>): string | null => {
  const log = w.source?.log;
  if (log) {
    const since = `still there since ${format(fromYmd(log.since), "d MMM")}`;
    if (!log.cause) return `${since[0].toUpperCase()}${since.slice(1)}`;
    return `${CAUSE_LABEL[log.cause as Cause] ?? log.cause} · ${since}`;
  }
  const list = (w.source?.exerciseIds ?? []).flatMap(id => names.get(id) ?? []);
  return list.length ? `on ${list.join(", ")}` : null;
};

/**
 * A start card's chips: every exercise of this workout its fix touches (`here`, startCards), all
 * of them. Ticked, a skip names them (`text`); an ease back in says what each becomes on its first
 * step: "Dip → Bench dip" with an easier step (`easier`, easierSteps), else "Shoulder shrug · 60%".
 * Unticked (left out of the fix), a chip shows only its `name`.
 */
export const fixChips = (
  w: Watched,
  names: Map<string, string>,
  easier: Map<string, string>
): { id: string; name: string; text: string }[] =>
  (w.here ?? []).flatMap(id => {
    const name = names.get(id);
    if (!name) return [];
    if (w.fix?.kind !== "easeSpot") return [{ id, name, text: name }];
    const step = easier.get(id);
    const stepName = step ? names.get(step) : null;
    const text = stepName ? `${name} → ${stepName}` : `${name} · ${pct(easeSpotPct(1))}`;
    return [{ id, name, text }];
  });

const pct = (p: number) => `${Math.round(p * 100)}%`;

/** The override sheet's red-text button */
export const anywayLabel = (w: Watched): string =>
  w.rule === "rampUp" ? "Train at 100% anyway" : "Keep anyway";

/** "You've <did> N times." on the override sheet, per rule (spec 2.4) */
const DID: Record<Rule, string> = {
  rampUp: "come back at full volume after a break",
  volume: "jumped this pattern's volume like this",
  pain: "trained through this pain",
  deload: "gone 5 or more weeks without a lighter week",
  empty: "trained at full volume after 3 low workouts",
  droppedOut: "kept an exercise out",
  massage: "trained right after a hard massage",
  // No past times: pastTimes gives none for it
  sideGap: "measured a side gap",
};

/** "You have no <comebacks> of your own yet" */
const NONE: Record<Rule, string> = {
  rampUp: "comebacks",
  volume: "volume jumps",
  pain: "times training through pain",
  deload: "long runs without a lighter week",
  empty: "runs of low workouts",
  droppedOut: "dropped exercises",
  massage: "workouts right after a hard massage",
  sideGap: "side gaps",
};

/** Sheet C's count sentence: "You've … 2 times. Both went wrong:" */
export const pastLine = (w: Watched, past: PastTimes): string => {
  const n = past.wrong.length;
  const went =
    n === past.count
      ? n === 1
        ? "It went wrong:"
        : n === 2
          ? "Both went wrong:"
          : "All went wrong:"
      : `${n} went wrong:`;
  return `You've ${DID[w.rule]} ${past.count} ${past.count === 1 ? "time" : "times"}. ${went}`;
};

/** Sheet D's last line */
export const noPastLine = (w: Watched): string =>
  `You have no ${NONE[w.rule]} of your own yet to compare with.`;

/** The Watch out row's suffix: "Queued", or the running fix ("Easing in", "Lighter week", "Lighter") */
export const stateLabel = (w: Watched): string | null => {
  if (w.state === "queued") return "Queued";
  if (w.state !== "active") return null;
  const kind = w.action?.fix?.kind;
  if (kind === "easeSpot") return "Easing back in";
  return kind === "easeIn" ? "Easing in" : kind === "deload" ? "Lighter week" : "Lighter";
};

/** A workout-start card's title: short, the fact itself ("Knee hurt 7/10", "Pull sets up 50% this week") */
export const cardTitle = (w: Watched): string => {
  switch (w.rule) {
    case "pain":
      if (w.title.endsWith("rising")) return w.title;
      if (w.severity === "red") return `${w.subject} hurt ${w.level}/10`;
      return w.startOnly ? `${w.subject} hurt before` : `${w.subject} still sore`;
    case "massage":
      return w.title.split(" · ")[0];
    case "volume":
      return `${w.subject} sets up ${w.level}% this week`;
    case "deload":
      return `${w.level} weeks without a lighter week`;
    default:
      return w.title;
  }
};

/**
 * What a lighter week does (applyFix): each exercise's sets halved, rounded up and at least one
 * fewer, for 7 days from its first workout
 */
export const LIGHTER_WEEK_EFFECT = "About half the sets for 7 days, same exercises";

/** A start card's green button and the line under it saying what it does; null with no fix */
export const fixButton = (
  w: Watched,
  names: Map<string, string>
): { label: string; effect: string } | null => {
  const fix = w.fix;
  if (!fix) return null;
  switch (fix.kind) {
    case "cap": {
      const label = (PATTERN_LABEL[fix.pattern as Pattern] ?? fix.pattern).toLowerCase();
      return fix.maxSets > 0
        ? { label: "Cap sets", effect: `${sets(fix.maxSets)} of ${label} left this week` }
        : { label: "Cut sets", effect: `1 set per ${label} exercise today` };
    }
    case "easeIn": {
      const p = EASE_STEPS[fix.step] ?? 1;
      const left = EASE_STEPS.length - fix.step + 1;
      return {
        label: "Ease in",
        effect: `${Math.round(p * 100)}% load today, full in ${left} workouts`,
      };
    }
    case "deload":
      return { label: "Make this a lighter week", effect: LIGHTER_WEEK_EFFECT };
    case "lighter":
      return { label: "Go lighter", effect: "Fewer sets today" };
    case "skip":
      return { label: "Skip them", effect: "Left out today" };
    case "easeSpot":
      return { label: "Ease back in", effect: "Easier versions, full in 3 workouts" };
    case "addBack":
      return { label: "Add it", effect: fixLabel(w, names, true) ?? "" };
  }
};
