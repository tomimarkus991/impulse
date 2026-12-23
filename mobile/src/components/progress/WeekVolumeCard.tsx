import { Icon } from "../ui/Icon";
import { addWeeks, differenceInCalendarWeeks, format, startOfWeek } from "date-fns";
import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import type { Pattern } from "../../db/types";
import { getTrainingGoal, setTrainingGoal } from "../../settings/trainingGoal";
import { SEED_ORDER } from "../../workout/exerciseSuggestions";
import {
  goalForWhy,
  goalLabel,
  modesOf,
  withMode,
  type GoalSetting,
} from "../../workout/progress/patternModes";
import type { ProgressExercise, ProgressSet } from "../../workout/progress/types";
import type { TimerCredit } from "../../workout/progress/timerCredits";
import {
  plannedByPattern,
  upcomingRoutines,
  type PlannedSession,
} from "../../workout/progress/plannedVolume";
import { weeklyVolume } from "../../workout/progress/weeklyVolume";
import {
  removableRoutines,
  weekSuggestions,
  type Suggestion,
  type SuggestionRoutine,
} from "../../workout/progress/weekSuggestions";
import { targetOf, weekAdvice, withTargets } from "../../workout/progress/weeklyGuide";
import { P } from "../P";
import { BalanceBar } from "./BalanceBar";
import { GoalSheet } from "./GoalSheet";
import { ModeSheet } from "./ModeSheet";
import { BAND, PLANNED, PatternRow } from "./PatternRow";
import { RoutinePickSheet } from "./RoutinePickSheet";
import { SuggestionCard } from "./SuggestionCard";

const Arrow = ({
  icon,
  label,
  enabled,
  onPress,
}: {
  icon: "chevron-left" | "chevron-right";
  label: string;
  enabled: boolean;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    disabled={!enabled}
    onPress={onPress}
    hitSlop={6}
    className="size-8 items-center justify-center rounded-lg bg-[#3a3a39]"
    style={{ opacity: enabled ? 1 : 0.3 }}
  >
    <Icon name={icon} size={16} color="#E5E5E7" />
  </Pressable>
);

const weekTitle = (offset: number, start: Date) =>
  offset === 0
    ? "This week"
    : offset === -1
      ? "Last week"
      : `Week of ${format(start, "d MMM yyyy")}`;

/**
 * A week's working sets per pattern, with a white tick at the 4-week average before it, then
 * that week's push / pull. Arrows page back to earlier weeks, as far as the first set. This week
 * also shows the sets still planned (routine events from today on, a workout in progress) as a
 * lighter tail on each bar, its number and colour go by where the week lands if they're all done,
 * and the patterns the plan leaves short become suggestion cards whose Add goes through `onAdd`,
 * which writes, shows the toast and calls `onUndone` if the user taps Undo. Earlier weeks get the
 * advice as plain lines.
 */
export const WeekVolumeCard = ({
  sets,
  exercises,
  credits,
  now,
  routines,
  planned,
  onAdd,
}: {
  sets: ProgressSet[];
  exercises: Map<string, ProgressExercise>;
  credits: TimerCredit[];
  now: Date;
  routines: SuggestionRoutine[];
  planned: PlannedSession[];
  onAdd: (card: Suggestion, onUndone: () => void) => void;
}) => {
  const [offset, setOffset] = useState(0);
  // The routine picked with "change", by pattern; forgotten when the week is paged away
  const [picked, setPicked] = useState<Map<string, number>>(new Map());
  // Adds by keyOf (pattern, routine, mode and the ask), so a reload that changes the card's text
  // can't show a stale "Added"; kept across paging for as long as the tab stays mounted
  const [added, setAdded] = useState<Set<string>>(new Set());
  // The card whose routine is being changed: a remove lists only routines with sets to give back
  const [changing, setChanging] = useState<{ pattern: string; remove: boolean } | null>(null);
  // The training goal sets each pattern's mode, and so its range; saved as soon as it changes
  const [goal, setGoalState] = useState<GoalSetting>(getTrainingGoal);
  const setGoal = (s: GoalSetting) => {
    setGoalState(s);
    setTrainingGoal(s);
  };
  const modes = useMemo(() => modesOf(goal), [goal]);
  const [goalOpen, setGoalOpen] = useState(false);
  // The pattern whose mode a card's ⋯ is changing
  const [modeFor, setModeFor] = useState<Pattern | null>(null);
  // The last opened pattern, so the ⋯ sheet keeps its title and check while it slides closed
  const [modeShown, setModeShown] = useState<Pattern | null>(null);
  const page = (to: number) => {
    setOffset(to);
    setPicked(new Map());
  };
  const first = sets.find(s => s.source !== "log");
  if (!first) return null;
  const shown = addWeeks(now, offset);
  const start = startOfWeek(shown, { weekStartsOn: 1 });
  const oldest = -differenceInCalendarWeeks(now, new Date(first.startedAt), { weekStartsOn: 1 });
  const week = weeklyVolume(sets, exercises, shown, credits);
  const { push, pull } = week;
  // Only this week has sets still to come
  const toCome =
    offset === 0 ? plannedByPattern(planned, exercises, now) : new Map<string, number>();
  // A pattern with only planned sets gets a 0 row, so its tail shows
  const withPlanned = [
    ...week.rows,
    ...[...toCome.keys()]
      .filter(p => !week.rows.some(r => r.pattern === p))
      .map(p => ({ pattern: p, thisWeek: 0, avg: 0, weeks: [0, 0, 0, 0] })),
  ];
  // Every pattern with a suggested range shows, at 0 too, so a missing one stands out
  const rows = withPlanned.length ? withTargets(withPlanned) : [];
  const plannedOf = (pattern: string) => toCome.get(pattern) ?? 0;
  // The advice goes by the week with its planned sets done, so it names only what the plan misses
  const advice = weekAdvice(
    rows.map(r => ({ ...r, thisWeek: r.thisWeek + plannedOf(r.pattern) })),
    push,
    pull,
    offset < 0,
    3,
    modes
  );
  // Built from every pattern with a range even for an empty week, so a pattern with nothing done
  // or planned gets a card too
  const items =
    offset === 0
      ? weekSuggestions({
          rows,
          push,
          pull,
          sets,
          exercises,
          routines,
          seedOrder: SEED_ORDER,
          picked,
          modes,
          planned: toCome,
          upcoming: upcomingRoutines(planned, now),
        })
      : null;
  // What the card asks is part of the key: after an Add the plan grows, and a pattern still short
  // asks again for the rest, which is a new card, not "Added"
  const keyOf = (card: Suggestion) =>
    `${card.kind}:${card.pattern}:${card.routine?.id}:${card.mode}:${card.n}:${card.inRoutine}`;
  const setAddedKey = (key: string, on: boolean) =>
    setAdded(prev => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  const scale = Math.max(
    ...rows.flatMap(r => {
      const t = targetOf(r.pattern, modes);
      return [r.thisWeek + plannedOf(r.pattern), r.avg, t ? (t.max ?? t.min * 1.5) : 0];
    }),
    1
  );
  const anyMaintain = rows.some(r => modes[r.pattern as Pattern] === "maintain");
  const anyPlanned = rows.some(r => plannedOf(r.pattern) > 0);
  return (
    <View className="bg-[#2c2c2b] rounded-2xl p-3.5">
      <View className="flex-row items-center gap-2 mb-2.5">
        <Arrow
          icon="chevron-left"
          label="Earlier week"
          enabled={offset > oldest}
          onPress={() => page(offset - 1)}
        />
        <P
          className="flex-1 text-[13px] text-[#8e8e93] uppercase text-center"
          style={{ letterSpacing: 0.8 }}
          numberOfLines={1}
        >
          {weekTitle(offset, start)} · sets
        </P>
        <Arrow
          icon="chevron-right"
          label="Later week"
          enabled={offset < 0}
          onPress={() => page(offset + 1)}
        />
      </View>
      {/* Under the header, whose one line has no room for it */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Goal: ${goalLabel(goal)}. Change`}
        onPress={() => setGoalOpen(true)}
        hitSlop={6}
        className="self-center -mt-1 mb-2.5 active:opacity-70"
      >
        {/* Several goals can wrap, so a second line stays centred under the first */}
        <P className="text-[12px] text-center" style={{ color: "#8E8E93" }}>
          Goal:{" "}
          <P className="text-[12px]" style={{ color: "#64D2FF" }}>
            {goalLabel(goal)}
          </P>{" "}
          ›
        </P>
      </Pressable>
      {!rows.length && (
        <P className="text-[14px] text-[#8e8e93] text-center py-3">No sets that week</P>
      )}
      <View className="gap-2">
        {rows.map(r => (
          <PatternRow
            key={r.pattern}
            row={r}
            target={targetOf(r.pattern, modes)}
            mode={modes[r.pattern as Pattern]}
            planned={plannedOf(r.pattern)}
            wide={anyPlanned}
            scale={scale}
          />
        ))}
      </View>
      {rows.length > 0 && (
        <View className="flex-row flex-wrap items-center mt-2.5">
          <P className="text-[12px] text-[#6b6b6e]">| = average of the 4 weeks before · </P>
          <View
            style={{
              width: 14,
              height: 8,
              marginRight: 4,
              backgroundColor: "#30D15840",
              borderWidth: 1,
              borderStyle: "dashed",
              borderColor: "#30D15899",
            }}
          />
          <P className="text-[12px] text-[#6b6b6e]">suggested</P>
          {anyMaintain && (
            <>
              <View
                style={{
                  width: 14,
                  height: 8,
                  marginLeft: 8,
                  marginRight: 4,
                  backgroundColor: BAND.grey.fill,
                  borderWidth: 1,
                  borderStyle: "dashed",
                  borderColor: BAND.grey.border,
                }}
              />
              <P className="text-[12px] text-[#6b6b6e]">maintain</P>
            </>
          )}
          {anyPlanned && (
            // Kept together, so a wrap doesn't part the swatch from its words
            <View className="flex-row items-center">
              <View
                style={{
                  width: 14,
                  height: 8,
                  marginLeft: 8,
                  marginRight: 4,
                  borderRadius: 2,
                  backgroundColor: PLANNED.fill,
                  borderWidth: 1,
                  borderStyle: "dashed",
                  borderColor: PLANNED.border,
                }}
              />
              <P className="text-[12px] text-[#6b6b6e]">planned, not done yet</P>
            </View>
          )}
        </View>
      )}
      {items
        ? items.length > 0 && (
            <View className="mt-3 pt-3 border-t border-[#3a3a39] gap-2">
              {items.map(item =>
                item.kind === "line" ? (
                  <AdviceLine key={item.text} text={item.text} />
                ) : (
                  <SuggestionCard
                    key={item.card.pattern}
                    card={item.card}
                    exercise={exercises.get(item.card.exercise?.id ?? "")}
                    added={!!item.card.routine && added.has(keyOf(item.card))}
                    mode={item.card.mode}
                    goal={goalForWhy(goal, item.card.pattern as Pattern)}
                    onMore={() => {
                      setModeFor(item.card.pattern as Pattern);
                      setModeShown(item.card.pattern as Pattern);
                    }}
                    onAdd={() => {
                      const key = keyOf(item.card);
                      setAddedKey(key, true);
                      onAdd(item.card, () => setAddedKey(key, false));
                    }}
                    onChange={() =>
                      setChanging({
                        pattern: item.card.pattern,
                        remove: item.card.kind === "remove",
                      })
                    }
                  />
                )
              )}
            </View>
          )
        : advice.length > 0 && (
            <View className="mt-3 pt-3 border-t border-[#3a3a39] gap-1.5">
              {advice.map(line => (
                <AdviceLine key={line} text={line} />
              ))}
            </View>
          )}
      {rows.length > 0 && <BalanceBar push={push} pull={pull} past={offset < 0} />}
      <RoutinePickSheet
        visible={changing !== null}
        routines={
          changing?.remove ? removableRoutines(changing.pattern, routines, exercises) : routines
        }
        onPick={id => {
          if (changing) setPicked(prev => new Map(prev).set(changing.pattern, id));
          setChanging(null);
        }}
        onClose={() => setChanging(null)}
      />
      <GoalSheet
        visible={goalOpen}
        goal={goal}
        onChange={setGoal}
        onClose={() => setGoalOpen(false)}
      />
      <ModeSheet
        open={modeFor !== null}
        pattern={modeShown}
        mode={(modeShown && modes[modeShown]) ?? "normal"}
        onPick={m => {
          if (modeFor) setGoal(withMode(goal, modeFor, m));
          setModeFor(null);
        }}
        onClose={() => setModeFor(null)}
      />
    </View>
  );
};

const AdviceLine = ({ text }: { text: string }) => (
  <View className="flex-row gap-2">
    <View className="size-1.5 rounded-full bg-[#FF9F0A] mt-[7px]" />
    <P className="flex-1 text-[13px] text-[#e5e5e7]">{text}</P>
  </View>
);
