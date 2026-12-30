import { ReportRoot } from "../../devReport/ReportOverlay";
import { Icon, type IconName } from "../ui/Icon";
import { format } from "date-fns";
import React, { useEffect, useRef, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ExerciseKind, LoadStyle, Section as WorkoutSection } from "../../db/types";
import { SECTION_LABEL } from "../../workout/labels";
import { ExerciseProgress } from "../progress/ExerciseProgress";
import {
  countPastAdds,
  finalCounts,
  applyTemplateChanges,
  loadTemplateRefs,
  SessionDetail,
  type SessionExercise,
  toDraft,
  updateWorkout,
} from "../../db/workoutSession";
import { useEvent } from "../../hooks/EventContext";
import {
  easySetCount,
  FINISH_OPEN_SECTIONS,
  finishSections,
  formatVolume,
  opensProgress,
  setsLine,
  VsLast,
  vsLastTime,
  workoutVolumeKg,
} from "../../workout/finishSummary";
import { routineOrder, routineSupersets } from "../../workout/routineOrder";
import { addedWarmup } from "../../workout/readyWarmups";
import { skipLabel } from "../../workout/pain";
import { averageReserveText, rpeFromReserve } from "../../workout/reserve";
import { sectionTimes, UsualTimes } from "../../workout/sectionTimes";
import { loadUsualTimes } from "../../db/sectionTimes";
import {
  checklistGroups,
  DiffLine,
  DiffRowText,
  diffRowText,
  savedChangesText,
  templateDiff,
} from "../../workout/templateDiff";
import type { SetDraft } from "../../workout/types";
import { P } from "../P";
import { finishCelebration } from "../../achievements/celebrate";
import type { BadgeState } from "../../achievements/types";
import { CardMoment } from "../achievements/CardMoment";
import { fillHint, HINTS } from "../../workout/hints";
import { useHint } from "../hints/useHint";
import { useHintScroll } from "../hints/hintScroll";
import { SLIDE_IN_MS, useAfter } from "../hints/useAfter";
import { HintMark } from "../hints/CoachMark";
import { holdCelebrations } from "../achievements/CelebrationHost";
import { UnlockedSection, useWorkoutUnlocks } from "../achievements/UnlockedSection";
import { HeroBackdrop, HeroIconButton } from "../presets/PresetHero";
import { RealButton } from "../ui/RealButton";
import { ReadinessBadge } from "./Battery";
import { Confetti } from "./Confetti";
import { RpePicker } from "./RpePicker";
import { RpeAimSheet } from "./RpeAimSheet";
import { SECTION_COLOR, SectionTimesCard } from "./SectionTimesCard";
import { useWorkoutClock } from "./WorkoutHero";
import {
  formatPause,
  isSplitSession,
  longPauses,
  pauseSummary,
  timeline as pauseTimeline,
} from "../../workout/pauseSummary";
import { withoutRewarm } from "../../workout/rewarm";
import { readinessLevel } from "../../workout/readiness";
import { applyAddedWeight, applyHarderStep } from "../../db/stepSuggestions";
import { useNextTime } from "../../hooks/useNextTime";
import type { PlanNextTime } from "../../workout/loadPlan";
import type { NextTimeLine } from "../../workout/nextTime";
import { PopoverMenu } from "../ui/PopoverMenu";
import { LivingFace } from "../ui/LivingFace";
import { TutorialDot } from "../ui/TutorialDot";
import { markHintSeen, useHintSeen } from "../../settings/hintsSeen";

const GREEN = "#30D158";
const RED = "#FF6961";
const MUTED = "#8e8e93";
const GREEN_BG = "rgba(48,209,88,0.15)";
/** A tendon plan's "Next time" line: waiting, ready to step, held by pain, target reached */
const PLAN_LOOK: Record<PlanNextTime["tone"], { icon: IconName; color: string; bg: string }> = {
  waiting: { icon: "hourglass", color: "#64d2ff", bg: "rgba(100,210,255,0.15)" },
  due: { icon: "arrow-up", color: GREEN, bg: GREEN_BG },
  held: { icon: "pause", color: "#FF9F0A", bg: "rgba(255,159,10,0.15)" },
  done: { icon: "check", color: GREEN, bg: GREEN_BG },
};
/** A bump a set with nothing left held back (roadmap 35): grey, nothing changes */
const HELD_LOOK = { icon: "pause" as IconName, color: "#8e8e93", bg: "rgba(142,142,147,0.15)" };
const CARD = "#2c2c2b";

/** The checklist's icon tile per line kind: what it shows, in which colour, on which tint */
const ROW_ICON: Record<
  DiffRowText["kind"],
  {
    icon?: IconName;
    glyph?: string;
    color: string;
    bg: string;
  }
> = {
  add: { icon: "add", color: GREEN, bg: "rgba(48,209,88,0.15)" },
  warmup: { icon: "flame", color: "#FF9F0A", bg: "rgba(255,159,10,0.15)" },
  remove: { icon: "remove", color: "#ff6961", bg: "rgba(255,69,58,0.15)" },
  // "×" as in sets × reps: the count changes, nothing is added
  sets: { glyph: "×", color: GREEN, bg: "rgba(48,209,88,0.15)" },
  order: { icon: "reorder", color: "#64d2ff", bg: "rgba(10,132,255,0.15)" },
  supersets: { icon: "superset", color: "#64d2ff", bg: "rgba(10,132,255,0.15)" },
};

const RowIcon = ({ kind }: { kind: DiffRowText["kind"] }) => {
  const { icon, glyph, color, bg } = ROW_ICON[kind];
  return (
    <View
      className="items-center justify-center size-6 rounded-[7px]"
      style={{ backgroundColor: bg }}
    >
      {icon ? (
        <Icon name={icon} size={16} color={color} />
      ) : (
        <P className="text-[16px] leading-[18px]" fontFamily="Rubik-Bold" style={{ color }}>
          {glyph}
        </P>
      )}
    </View>
  );
};

/**
 * One block of the page. A section with no body is left out, title and all. `onTitle`: the title
 * is tappable (dashed underline), e.g. "How hard was it?" opens what to aim for. `dot`: a tutorial
 * dot after the tappable title, until it is first tapped
 */
type Section = {
  key: string;
  title?: string;
  onTitle?: () => void;
  dot?: boolean;
  body: React.ReactNode | null;
};

const SectionView = ({
  title,
  onTitle,
  dot = false,
  children,
}: {
  title?: string;
  onTitle?: () => void;
  dot?: boolean;
  children: React.ReactNode;
}) => {
  const text = title ? (
    <P
      className="text-[13px] uppercase tracking-wider text-[#8e8e93]"
      fontFamily="Rubik-Bold"
      style={
        onTitle ? { textDecorationLine: "underline", textDecorationStyle: "dashed" } : undefined
      }
    >
      {title}
    </P>
  ) : null;
  return (
    <View className="gap-2">
      {text && onTitle ? (
        // The dot sits outside the button: beside the text, taking it out dropped the underline
        // on Android
        <View className="self-start flex-row items-center gap-2">
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Explains what to aim for"
            onPress={onTitle}
            hitSlop={8}
            className="active:opacity-70"
          >
            {text}
          </Pressable>
          {dot && <TutorialDot />}
        </View>
      ) : (
        text
      )}
      {children}
    </View>
  );
};

const Tile = ({ value, label }: { value: string; label: string }) => (
  <View className="flex-1 gap-0.5 p-3 rounded-[16px]" style={{ backgroundColor: CARD }}>
    <P
      className="text-[22px] leading-[28px] text-white"
      fontFamily="Rubik-ExtraBold"
      style={{ fontVariant: ["tabular-nums"] }}
      numberOfLines={1}
      adjustsFontSizeToFit
    >
      {value}
    </P>
    <P className="text-[13px] text-[#8e8e93]">{label}</P>
  </View>
);

const VsBadge = ({ vs }: { vs: VsLast }) => {
  const [text, color] =
    vs.type === "up"
      ? [`▲ ${vs.label}`, GREEN]
      : vs.type === "down"
        ? [`▼ ${vs.label}`, RED]
        : vs.type === "same"
          ? ["= same", MUTED]
          : ["first time", MUTED];
  return (
    <P className="text-[14px]" fontFamily="Rubik-SemiBold" style={{ color }}>
      {text}
    </P>
  );
};

/**
 * How the workout went, as one full page, shown once it has ended: a preset-coloured header with
 * confetti, time / sets / volume, each exercise against last time on the workout's timeline, then
 * the template changes. Head back (or ⌄, or the back button) applies the ticked template changes
 * and returns to the finished workout; nothing asks again, the workout already ended. It can be
 * reopened later (calendar, hero) without confetti.
 */
export const FinishPage = ({
  detail,
  title,
  color,
  lastByWe,
  bandNames,
  library,
  celebrate: celebrateOnOpen = true,
  onDone,
}: {
  detail: SessionDetail;
  title: string;
  color: string;
  /** Last time's work sets per workout exercise (the same ones the ghosts use) */
  lastByWe: Map<string, SetDraft[]>;
  bandNames: Map<string, string>;
  /** The phone's exercises: a ready warm-up counts only the drills the phone has */
  library: { has: (id: string) => boolean };
  /** Confetti on opening; false when the results are reopened later */
  celebrate?: boolean;
  /** `saved` says what the ticked rows changed, for a toast; none when nothing was ticked */
  onDone: (saved?: string) => void;
}) => {
  const insets = useSafeAreaInsets();
  const { workout } = detail;
  const clock = useWorkoutClock(workout);
  const [lines, setLines] = useState<DiffLine[]>([]);
  const [templateNames, setTemplateNames] = useState<Map<string, string>>(new Map());
  // templateItemId → its routine section, for the checklist's section headings
  const [itemSections, setItemSections] = useState<Map<string, string>>(new Map());
  const [pastAdds, setPastAdds] = useState<Map<string, number>>(new Map());
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [celebrate, setCelebrate] = useState(celebrateOnOpen);
  // No effort picked yet: the sets' reps in reserve pick it (spec 33), saved at once and changeable.
  // Only on finishing: results reopened later never write an effort on their own
  const [prefill] = useState(() =>
    workout.rpe != null || !celebrateOnOpen
      ? null
      : rpeFromReserve(
          detail.exercises
            .filter(e => e.section !== "warmup")
            .flatMap(e => e.sets.filter(s => !s.warmup && !s.skipped).map(s => s.reserve))
        )
  );
  // The effort hint's "about 2 more reps": the same answers, averaged
  const [guessLeft] = useState(() =>
    prefill == null
      ? null
      : averageReserveText(
          detail.exercises
            .filter(e => e.section !== "warmup")
            .flatMap(e => e.sets.filter(s => !s.warmup && !s.skipped).map(s => s.reserve))
        )
  );
  const [aimOpen, setAimOpen] = useState(false);
  // The tutorial dot after "How hard was it?", until the title is first tapped
  const aimSeen = useHintSeen("rpeAim");
  const [rpe, setRpe] = useState(workout.rpe ?? prefill);
  const [savedRpe, setSavedRpe] = useState(workout.rpe);
  // As the picker does: write, then the calendar's effort and the badges re-read it
  useEffect(() => {
    if (prefill == null) return;
    updateWorkout(workout.id, { rpe: prefill }).then(() => {
      reloadWorkoutStatus();
      setSavedRpe(prefill);
    });
  }, []);
  const { unlocks, context, loaded } = useWorkoutUnlocks(workout.id, savedRpe);
  const celebration = finishCelebration(unlocks, workout.id);
  // The reveal plays for the first unlocks the page loads, never for a later reload (RPE saved)
  const [reveal, setReveal] = useState<BadgeState | null>(null);
  const firstLoad = useRef(true);
  useEffect(() => {
    if (!firstLoad.current || !loaded) return;
    firstLoad.current = false;
    if (celebrateOnOpen && celebration.moment === "reveal") setReveal(celebration.top);
  }, [loaded, unlocks]);
  // Coach marks (roadmap 9 ②), once the page has slid in and the Elite reveal has closed.
  // effort first: the guessed score, while it is still the guess
  const slidIn = useAfter(SLIDE_IN_MS);
  const calm = slidIn && loaded && !reveal;
  // The Head back footer covers the window's bottom
  const [footer, setFooter] = useState(0);
  const effortHint = useHint("effort", calm && prefill != null && rpe === prefill, {
    bottom: footer,
  });
  const { targetRef: effortRef } = effortHint;
  const badgeHint = useHint("badge", calm && unlocks.length > 0, { bottom: footer });
  const { targetRef: badgeRef } = badgeHint;
  const hintScroll = useHintScroll(effortHint, badgeHint);
  // Quiet badges wait while the page is open (spec 4), then check once it closes
  useEffect(() => {
    holdCelebrations(true);
    return () => holdCelebrations(false);
  }, []);
  const [usual, setUsual] = useState<UsualTimes | null>(null);
  // "vs last time": main and accessory open, warm-up folded; a tapped row opens its progress
  const [openSections, setOpenSections] = useState<Set<WorkoutSection>>(
    new Set(FINISH_OPEN_SECTIONS)
  );
  const [progressFor, setProgressFor] = useState<string | null>(null);
  const { reloadWorkoutStatus } = useEvent();
  const paused = pauseSummary(workout);
  const pauseBar = pauseTimeline(workout);
  const split = isSplitSession(workout);
  // A re-warm counts once one of its drills was done
  const rewarmed = detail.exercises.some(e => e.rewarm && e.sets.some(s => !s.skipped));
  const startLevel = readinessLevel(workout.readiness);
  const resumeLevel = readinessLevel(workout.resumeReadiness);
  const nextTime = useNextTime(detail);
  // Use on a "Next time" line: what the routine now plans, by workout exercise
  const [usedNext, setUsedNext] = useState<Map<string, string>>(new Map());
  // Use on a line with several ladders: which step
  const [stepMenuFor, setStepMenuFor] = useState<Extract<NextTimeLine, { kind: "step" }> | null>(
    null
  );

  // Final statuses (already written when the workout ended)
  const counts = finalCounts(detail);
  const countById = new Map(counts.map(c => [c.id, c]));

  // Only workouts made in the app have real set times
  const times =
    workout.source === "app"
      ? sectionTimes(
          workout,
          detail.exercises.flatMap(we => we.sets.map(s => ({ ...s, section: we.section })))
        )
      : null;

  useEffect(() => {
    if (workout.presetId == null || !times) return;
    let live = true;
    // Compared with the workouts before this one, also when reopened later
    loadUsualTimes(workout.presetId, workout.startedAt)
      .then(u => live && setUsual(u))
      .catch(e => console.warn("Finish page: usual section times failed to load", e));
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      // No preset means no template to update (applyTemplateChanges would ignore the lines)
      // A failed checklist must never trap the page: Head back then applies no template changes
      if (workout.presetId != null) {
        try {
          const template = await loadTemplateRefs(workout.presetId);
          // Moved during the workout: offer to keep the order, unticked like every suggestion
          // Re-warm rows were for today only: they change nothing in the routine
          const today = withoutRewarm(detail.exercises, detail.exercises);
          const order = routineOrder(template, today);
          const supersets = routineSupersets(template, today);
          // A whole ready warm-up added today is one line, ticked: it was picked on purpose
          const warm = addedWarmup(
            today
              .filter(e => e.status === "added")
              .map(e => ({
                workoutExerciseId: e.id,
                exerciseId: e.exerciseId,
                section: e.section,
              })),
            template.map(t => t.exerciseId),
            library
          );
          const diff: DiffLine[] = [
            ...(warm ? [{ type: "warmup" as const, ...warm, checked: true }] : []),
            ...templateDiff(template, withoutRewarm(counts, detail.exercises)).filter(
              l =>
                !(warm && l.type === "add" && warm.workoutExerciseIds.includes(l.workoutExerciseId))
            ),
            ...(order.moves.length ? [{ type: "order" as const, ...order, checked: false }] : []),
            // Regrouped during the workout: offer to keep the supersets, unticked too
            ...(supersets ? [{ type: "supersets" as const, ...supersets, checked: false }] : []),
          ];
          const addedIds = diff.flatMap(l => (l.type === "add" ? [l.exerciseId] : []));
          const adds = addedIds.length
            ? await countPastAdds(workout.presetId, addedIds, workout.id)
            : new Map<string, number>();
          if (!live) return;
          setPastAdds(adds);
          setTemplateNames(
            new Map(template.flatMap(t => (t.name ? [[t.exerciseId, t.name]] : [])))
          );
          setItemSections(new Map(template.map(t => [t.id, t.section])));
          setLines(diff);
        } catch (e) {
          console.warn("Finish page: template checklist failed to load", e);
        }
      }
      if (live) setReady(true);
    })();
    return () => {
      live = false;
    };
    // Loaded once per opening; the workout can't change behind this page
  }, []);

  const name = (exerciseId: string) =>
    detail.exercises.find(e => e.exerciseId === exerciseId)?.exercise.name ??
    templateNames.get(exerciseId) ??
    "Exercise";

  let done = 0;
  let planned = 0;
  for (const we of detail.exercises) {
    const c = countById.get(we.id);
    if (!c || c.status === "skipped") continue;
    const work = c.workSets - c.skippedSets;
    done += work;
    planned += Math.max(we.plannedSets - c.skippedSets, work);
  }
  // The Warm-up section stays out, as in the Progress tab
  const volume = workoutVolumeKg(
    detail.exercises
      .filter(we => we.section !== "warmup")
      .map(we => ({
        kind: we.exercise.kind as ExerciseKind,
        sets: we.sets.filter(s => !s.skipped),
      }))
  );

  // What Head back saves; nothing while the checklist is still loading
  const ticked = ready ? lines.filter(l => l.checked) : [];

  const headBack = () => {
    if (busy) return; // a double tap would add template items twice
    setBusy(true);
    try {
      // Still loading the checklist: leave without template changes rather than wait
      if (ready) applyTemplateChanges(detail, lines);
    } catch (e) {
      // The transaction rolled back, so the template is as it was; say why and let them try again
      setBusy(false);
      Alert.alert("Couldn't update the template", e instanceof Error ? e.message : String(e));
      return;
    }
    onDone(savedChangesText(ticked.map(rowText)) ?? undefined);
  };

  const timelineRow = (we: SessionExercise) => {
    // A re-warm drill never done is left as added, not skipped: it reads as skipped here
    const skipped =
      countById.get(we.id)?.status === "skipped" || (we.rewarm && !we.sets.some(s => !s.skipped));
    const kind = we.exercise.kind as ExerciseKind;
    const today = we.sets.filter(s => !s.skipped).map(toDraft);
    const vs = skipped ? null : vsLastTime(today, lastByWe.get(we.id), kind);
    // Sets tagged Easy during the workout: the move is getting easier
    const easy = skipped ? 0 : easySetCount(we.sets);
    // Main and accessory rows open the exercise's progress; a warm-up has none worth showing
    const opens = opensProgress(we.section, skipped);
    return (
      <Pressable
        key={we.id}
        disabled={!opens}
        accessibilityRole={opens ? "button" : undefined}
        accessibilityHint={opens ? "Opens its progress" : undefined}
        onPress={() => setProgressFor(we.exerciseId)}
        className="gap-0.5 px-3 py-2.5 rounded-[14px] active:opacity-70"
        style={{ backgroundColor: CARD, opacity: skipped ? 0.55 : 1 }}
      >
        <View
          className="absolute rounded-full size-3"
          style={{ left: -21, top: 16, backgroundColor: skipped ? "#5a5a5e" : color }}
        />
        <View className="flex-row items-center gap-2">
          <P className="flex-1 text-[16px] text-white" fontFamily="Rubik-SemiBold">
            {we.exercise.name}
          </P>
          {vs && <VsBadge vs={vs} />}
          {opens && <Icon name="chevron-right" size={14} color={MUTED} />}
        </View>
        <P className="text-[14px] text-[#a1a1a6]" numberOfLines={2}>
          {skipped
            ? "skipped"
            : setsLine(today, kind, we.exercise.loadStyle as LoadStyle, bandNames)}
        </P>
        {easy > 0 && (
          <View className="flex-row items-center gap-1.5 mt-1">
            <Icon name="arrow-up" size={13} color={GREEN} />
            <P className="text-[13px]" fontFamily="Rubik-Medium" style={{ color: GREEN }}>
              Getting easier
            </P>
            <View
              className="rounded-[6px] px-1.5"
              style={{ backgroundColor: "rgba(48,209,88,0.15)" }}
            >
              <P className="text-[12px]" fontFamily="Rubik-Medium" style={{ color: GREEN }}>
                Easy
              </P>
            </View>
            <P className="text-[13px]" fontFamily="Rubik-Medium" style={{ color: GREEN }}>
              {`on ${easy} ${easy === 1 ? "set" : "sets"}`}
            </P>
          </View>
        )}
      </Pressable>
    );
  };

  // One timeline per section; warm-up starts folded to its exercise names
  const timeline = (
    <View className="gap-3">
      {finishSections(detail.exercises).map(({ section, list }) => {
        const open = openSections.has(section);
        return (
          <View key={section} className="gap-2">
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              onPress={() =>
                setOpenSections(o => {
                  const next = new Set(o);
                  if (open) next.delete(section);
                  else next.add(section);
                  return next;
                })
              }
              className="flex-row items-center gap-2 py-1 active:opacity-60"
            >
              <P className="text-[13px] uppercase text-[#a1a1a6]" fontFamily="Rubik-SemiBold">
                {SECTION_LABEL[section]}
              </P>
              <P className="flex-1 text-[13px] text-[#6e6e73]">{list.length}</P>
              <Icon name={open ? "chevron-down" : "chevron-right"} size={14} color={MUTED} />
            </Pressable>
            {open ? (
              <View className="relative gap-2" style={{ paddingLeft: 22 }}>
                <View
                  className="absolute bg-[#3a3a39]"
                  style={{ left: 5, top: 16, bottom: 16, width: 2 }}
                />
                {list.map(timelineRow)}
              </View>
            ) : (
              <P
                className="px-3 py-2.5 rounded-[14px] text-[14px] text-[#a1a1a6]"
                style={{ backgroundColor: CARD }}
                numberOfLines={2}
              >
                {list.map(we => we.exercise.name).join(", ")}
              </P>
            )}
          </View>
        );
      })}
    </View>
  );

  /** Use: the routine only (the workout is done); before Head back applies the ticked lines */
  const takeNext = (line: NextTimeLine, stepId?: string) => {
    if (workout.presetId == null || line.kind === "bump" || line.kind === "held") return;
    if (line.kind === "plan") return;
    const routine = {
      presetId: workout.presetId,
      exerciseId: line.exerciseId,
      section: line.section,
    };
    if (line.kind === "step" && !stepId && line.steps.length > 1) return setStepMenuFor(line);
    try {
      if (line.kind === "weight") applyAddedWeight(routine, line.kg);
      else applyHarderStep(routine, stepId ?? line.steps[0].id);
    } catch (e) {
      Alert.alert("Couldn't change the routine", e instanceof Error ? e.message : String(e));
      return;
    }
    const done =
      line.kind === "weight"
        ? `Routine now plans +${line.kg} kg`
        : `Routine now uses ${line.steps.find(x => x.id === (stepId ?? line.steps[0].id))!.name}`;
    setUsedNext(m => new Map(m).set(line.weId, done));
  };

  const nextList = (
    <View className="overflow-hidden rounded-[14px]" style={{ backgroundColor: "#2a2a29" }}>
      {nextTime.map((line, i) => {
        const used = usedNext.get(line.weId);
        const change =
          line.kind === "bump"
            ? ` next time ${line.text}`
            : line.kind === "held"
              ? " same load next time"
              : line.kind === "plan"
                ? ` ${line.change}`
                : line.kind === "weight"
                  ? ` ready for +${line.kg} kg`
                  : ` ready for ${line.steps.map(x => x.name).join(" or ")}`;
        const look =
          line.kind === "plan"
            ? PLAN_LOOK[line.tone]
            : line.kind === "held"
              ? HELD_LOOK
              : {
                  icon: (line.kind === "bump" ? "add" : "arrow-up") as IconName,
                  color: GREEN,
                  bg: GREEN_BG,
                };
        return (
          <View
            key={line.weId}
            className="flex-row items-center gap-3 px-3 py-2.5 min-h-[52px]"
            style={i > 0 ? { borderTopWidth: 1, borderTopColor: "#353534" } : undefined}
          >
            <View
              className="items-center justify-center size-6 rounded-[7px]"
              style={{ backgroundColor: look.bg }}
            >
              <Icon name={look.icon} size={16} color={look.color} />
            </View>
            <View className="flex-1 gap-0.5">
              <P className="text-[15px] text-white" fontFamily="Rubik-Medium" numberOfLines={2}>
                {line.name}
                <P fontFamily="Rubik-Bold" style={{ color: look.color }}>
                  {change}
                </P>
              </P>
              <P className="text-[12px]" style={{ color: used ? GREEN : MUTED }}>
                {used ? `✓ ${used}` : line.reason}
              </P>
            </View>
            {line.kind !== "bump" && line.kind !== "held" && line.kind !== "plan" && !used && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Use${change} in ${title}`}
                onPress={() => takeNext(line)}
                hitSlop={6}
                className="rounded-[8px] px-2.5 py-1 bg-[#0A84FF] overflow-hidden active:opacity-70"
              >
                <LivingFace radius={8} scale={0.5} />
                <P className="text-[13px] text-white" fontFamily="Rubik-SemiBold">
                  Use
                </P>
              </Pressable>
            )}
          </View>
        );
      })}
    </View>
  );

  const rowText = (line: DiffLine) => {
    if (line.type !== "remove")
      return diffRowText(line, {
        name,
        pastAdds: line.type === "add" ? pastAdds.get(line.exerciseId) : undefined,
      });
    // A remove line's exercise still has its row when skipped (an easier step swapped in counts as
    // the routine's exercise); removed from the workout, it has none
    const we = detail.exercises.find(
      e => (countById.get(e.id)?.routineExerciseId ?? e.exerciseId) === line.exerciseId
    );
    const why = we && skipLabel(we.skipPain);
    return diffRowText(line, {
      name,
      skipped: we ? { label: why ? why.text : null, icon: why ? why.icon : undefined } : null,
    });
  };

  const checklist = (
    <View className="gap-2.5">
      {/* First-timers don't know the icons: say what ticking does */}
      <P className="text-[13px] text-[#a1a1a6]">
        Tick what should change next time. Unticked stays as it is.
      </P>
      {checklistGroups(lines, {
        row: id => detail.exercises.find(e => e.id === id)?.section,
        item: id => itemSections.get(id),
      }).map(({ section, items }) => (
        <View key={section ?? "layout"} className="gap-1.5">
          {section && (
            <View className="flex-row items-center gap-1.5 px-0.5 mt-1">
              {section === "warmup" && <Icon name="flame" size={14} color={SECTION_COLOR.warmup} />}
              <P
                className="text-[12px] uppercase tracking-[0.7px]"
                fontFamily="Rubik-Bold"
                style={{ color: SECTION_COLOR[section] }}
              >
                {SECTION_LABEL[section]}
              </P>
            </View>
          )}
          <View className="overflow-hidden rounded-[14px]" style={{ backgroundColor: "#2a2a29" }}>
            {items.map(({ line, index: i }, n) => {
              const row = rowText(line);
              return (
                <Pressable
                  key={i}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: line.checked }}
                  accessibilityLabel={row.label}
                  onPress={() =>
                    setLines(ls => ls.map((l, j) => (j === i ? { ...l, checked: !l.checked } : l)))
                  }
                  className="flex-row items-center gap-3 px-3 py-2.5 min-h-[52px]"
                  style={n > 0 ? { borderTopWidth: 1, borderTopColor: "#353534" } : undefined}
                >
                  <RowIcon kind={row.kind} />
                  <View className="flex-1 gap-0.5">
                    <P
                      className="text-[15px] text-white"
                      fontFamily="Rubik-Medium"
                      numberOfLines={2}
                    >
                      {row.action?.at === "start" && (
                        <P fontFamily="Rubik-Bold" style={{ color: ROW_ICON[row.kind].color }}>
                          {`${row.action.text} `}
                        </P>
                      )}
                      {row.title}
                      {row.action?.at === "end" && (
                        <P fontFamily="Rubik-Bold" style={{ color: ROW_ICON[row.kind].color }}>
                          {` ${row.action.text}`}
                        </P>
                      )}
                    </P>
                    <View className="flex-row items-center gap-1">
                      {row.reasonIcon && <Icon name={row.reasonIcon} size={13} />}
                      <P className="flex-shrink text-[12px] text-[#8e8e93]">{row.reason}</P>
                    </View>
                  </View>
                  <Icon
                    name={line.checked ? "checkbox" : "checkbox-empty"}
                    size={24}
                    color={line.checked ? "#0A84FF" : MUTED}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );

  const sections: Section[] = [
    {
      key: "achievements",
      title: "Unlocked",
      body: unlocks.length ? (
        <UnlockedSection
          unlocks={unlocks}
          context={context}
          workoutId={workout.id}
          celebrate={celebrateOnOpen}
          topRef={badgeRef}
        />
      ) : null,
    },
    {
      key: "rpe",
      title: "How hard was it?",
      onTitle: () => {
        markHintSeen("rpeAim");
        setAimOpen(true);
      },
      dot: !aimSeen,
      body: (
        <View ref={effortRef} collapsable={false}>
          <RpePicker
            value={rpe}
            onChange={n => {
              effortHint.close();
              setRpe(n);
              // The calendar card's effort reads the workout status; achievements re-check after the write
              updateWorkout(workout.id, { rpe: n }).then(() => {
                reloadWorkoutStatus();
                setSavedRpe(n);
              });
            }}
          />
        </View>
      ),
    },
    {
      key: "stats",
      body: (
        <View className="gap-2">
          <View className="flex-row gap-2">
            <Tile value={clock} label="time" />
            <Tile value={`${done}/${planned}`} label="sets" />
            <Tile value={formatVolume(volume)} label="volume" />
          </View>
          {paused.totalMs >= 60_000 && (
            <P className="text-[14px] text-[#8e8e93]">
              {`Paused ${formatPause(paused.totalMs)}` +
                (paused.count != null
                  ? ` · ${paused.count} ${paused.count === 1 ? "pause" : "pauses"}`
                  : "")}
            </P>
          )}
          {pauseBar.length > 0 && (
            // Trained and paused stretches from the start to the finish
            <View
              className="flex-row h-2.5 overflow-hidden rounded-[5px]"
              style={{ gap: 2 }}
              accessible
              accessibilityLabel={`Trained and paused over the workout, ${formatPause(paused.totalMs)} paused`}
            >
              {pauseBar.map((p, i) => (
                <View
                  key={i}
                  style={{
                    flex: p.ms,
                    backgroundColor: p.kind === "trained" ? "#30D158" : "#3a3a39",
                  }}
                />
              ))}
            </View>
          )}
        </View>
      ),
    },
    {
      key: "sectionTimes",
      title: "Time by section",
      body: times ? (
        <SectionTimesCard
          times={times}
          usual={usual}
          pauses={longPauses(workout)}
          rewarmed={rewarmed}
        />
      ) : null,
    },
    { key: "next", title: "Next time", body: nextTime.length ? nextList : null },
    { key: "exercises", title: "vs last time", body: timeline },
    { key: "template", title: `Update ${title}?`, body: lines.length ? checklist : null },
    {
      key: "note",
      title: "Note",
      body: workout.note ? <P className="text-[15px] text-[#a1a1a6]">{workout.note}</P> : null,
    },
  ];

  const subtitle = [
    format(new Date(workout.startedAt), "EEE d MMM"),
    workout.bodyweightKg != null ? `${workout.bodyweightKg} kg` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      // Android back closes the Elite reveal first, then the page
      onRequestClose={reveal ? () => setReveal(null) : headBack}
    >
      <ReportRoot>
        <View className="flex-1 bg-background">
          <ScrollView contentContainerStyle={{ paddingBottom: 24 }} {...hintScroll.props}>
            <View
              className="overflow-hidden rounded-b-[28px] px-5 pb-6"
              style={{ backgroundColor: color, paddingTop: insets.top + 8 }}
            >
              <HeroBackdrop />
              <View className="flex-row">
                <HeroIconButton
                  icon="chevron-down"
                  label="Back to the workout"
                  onPress={headBack}
                />
              </View>
              <P
                className="mt-4 text-[13px] uppercase tracking-wider text-white/85"
                fontFamily="Rubik-Bold"
              >
                Workout done
              </P>
              <P
                className="text-[32px] leading-[38px] text-white"
                fontFamily="Rubik-ExtraBold"
                numberOfLines={2}
                accessibilityRole="header"
              >
                {title}
              </P>
              <View className="flex-row flex-wrap items-center mt-1 gap-x-2">
                <P className="text-[15px] text-white/90" fontFamily="Rubik-Medium">
                  {subtitle}
                </P>
                {workout.readiness != null && (
                  // A dark backing so every battery colour reads on any preset colour, as in the hero
                  <View
                    className="justify-center px-3 h-8 rounded-full"
                    style={{ backgroundColor: "rgba(0,0,0,0.25)" }}
                  >
                    <ReadinessBadge
                      value={workout.readiness}
                      textClassName="text-[15px] text-white"
                      fontFamily="Rubik-Medium"
                    />
                  </View>
                )}
                {startLevel && resumeLevel && (
                  <P className="text-[15px] text-white/90" fontFamily="Rubik-Medium">
                    {`Ready ${startLevel.label} → ${resumeLevel.label}`}
                  </P>
                )}
                {split && (
                  <View
                    className="justify-center px-3 h-7 rounded-full"
                    style={{ backgroundColor: "rgba(0,0,0,0.25)" }}
                  >
                    <P className="text-[13px] text-white/85" fontFamily="Rubik-SemiBold">
                      Split session
                    </P>
                  </View>
                )}
              </View>
              {/* The confetti waits for the unlocks to load and for the Elite reveal to close */}
              {celebrate && loaded && !reveal && (
                <View style={{ position: "absolute", right: 72, top: insets.top + 64 }}>
                  <Confetti accent="#FFFFFF" onDone={() => setCelebrate(false)} />
                </View>
              )}
            </View>
            <View className="gap-6 px-4 mt-5">
              {sections
                .filter(s => s.body != null)
                .map(s => (
                  <SectionView key={s.key} title={s.title} onTitle={s.onTitle} dot={s.dot}>
                    {s.body}
                  </SectionView>
                ))}
            </View>
          </ScrollView>
          {/* The status bar is see-through: keep the page from scrolling visibly behind it */}
          <View
            pointerEvents="none"
            className="absolute top-0 left-0 right-0"
            style={{ height: insets.top, backgroundColor: color }}
          />
          <PopoverMenu
            visible={stepMenuFor !== null}
            onClose={() => setStepMenuFor(null)}
            items={(stepMenuFor?.steps ?? []).map(step => ({
              key: step.id,
              label: step.name,
              description: `${title} uses it from the next workout.`,
              icon: "arrow-up" as const,
              onPress: () => stepMenuFor && takeNext(stepMenuFor, step.id),
            }))}
          />
          <View
            className="px-4 pt-3"
            style={{ paddingBottom: insets.bottom + 12 }}
            onLayout={e => setFooter(e.nativeEvent.layout.height)}
          >
            <RealButton
              variant="success"
              // Ticked rows save on the way out: say so
              icon={ticked.length ? "check" : "arrow-left"}
              title={ticked.length ? "Save and head back" : "Head back"}
              disabled={busy}
              onPress={headBack}
            />
          </View>
          {reveal && <CardMoment state={reveal} moment="reveal" onDone={() => setReveal(null)} />}
          <HintMark
            id="effort"
            hint={effortHint}
            title={fillHint(HINTS.effort.title, { n: prefill ?? "" })}
            body={fillHint(HINTS.effort.body, { left: guessLeft ?? "" })}
          />
          {aimOpen && <RpeAimSheet onClose={() => setAimOpen(false)} />}
          <HintMark id="badge" hint={badgeHint} title={HINTS.badge.title} body={HINTS.badge.body} />
        </View>
        {/* Its own popup: the Progress route would open behind this one */}
        {progressFor && (
          <Modal
            visible
            animationType="slide"
            presentationStyle="fullScreen"
            statusBarTranslucent
            onRequestClose={() => setProgressFor(null)}
          >
            <ExerciseProgress exerciseId={progressFor} onClose={() => setProgressFor(null)} />
          </Modal>
        )}
      </ReportRoot>
    </Modal>
  );
};
