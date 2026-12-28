import { format, isSameDay, set } from "date-fns";
import React, { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { ensureMobilityPreset } from "../../../db/mobility";
import { loadGoalDraftData } from "../../../db/goalDraftData";
import { loadPresets } from "../../../db/presets";
import { loadDraftWeeks, planDrafts } from "../../../db/weekDrafts";
import { useEvent } from "../../../hooks/EventContext";
import {
  dismissWeekDrafts,
  dropWeekDraft,
  loadWeekDraftState,
} from "../../../settings/nextWeekDrafts";
import { useTrainingGoal } from "../../../settings/trainingGoal";
import { GOAL_DRAFT_KEY, goalDraft, goalLine } from "../../../workout/goalDraft";
import { MOBILITY_ROUTINES, mobilityTitle } from "../../../workout/mobilityRoutines";
import { draftWeek, showsDrafts, weekKey, type WeekDraft } from "../../../workout/nextWeekDraft";
import { goalLabel } from "../../../workout/progress/patternModes";
import { P } from "../../P";
import { RealButton } from "../../ui/RealButton";
import { RealChip } from "../../ui/RealChip";
import { Sheet } from "../../ui/Sheet";

/**
 * Next week's drafts for the week page starting `weekStart` (none unless it's next week and today
 * is Friday to Sunday). Reloads when the calendar's events change, so an accepted draft becomes
 * its event and leaves the list.
 */
export const useWeekDrafts = (weekStart: Date) => {
  const { presets, events, dataVersion } = useEvent();
  const enabled = showsDrafts(weekStart, new Date());
  const week = weekKey(weekStart);
  const [drafts, setDrafts] = useState<WeekDraft[]>([]);
  const [dismissed, setDismissed] = useState(false);

  const goal = useTrainingGoal();

  const load = useCallback(async () => {
    const state = loadWeekDraftState(week);
    if (!enabled) return { dismissed: state.dismissed, drafts: [] };
    const { source, target } = await loadDraftWeeks(weekStart);
    const drafts = draftWeek({ weekStart, source, target, presets, dropped: state.dropped });
    // Next to the copies: at most one more, for the training goal (roadmap 29)
    // Without copies it never shows, so skip the queries
    if (!drafts.length) return { dismissed: state.dismissed, drafts };
    const { presetSets, lastEvents } = await loadGoalDraftData(weekStart);
    const extra = goalDraft({
      weekStart,
      drafts,
      target,
      lastEvents,
      presets,
      presetSets,
      goal,
      dropped: state.dropped,
    });
    return { dismissed: state.dismissed, drafts: extra ? [...drafts, extra] : drafts };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, week, presets, goal]);
  const show = (r: { dismissed: boolean; drafts: WeekDraft[] }) => {
    setDismissed(r.dismissed);
    setDrafts(r.drafts);
  };
  const reload = () => load().then(show);

  useEffect(() => {
    let live = true;
    load().then(r => {
      if (live) show(r);
    });
    return () => {
      live = false;
    };
  }, [load, events, dataVersion]);

  return {
    drafts: dismissed ? [] : drafts,
    week,
    goalName: goalLabel(goal),
    reload,
    dismiss: () => setDismissed(true),
  };
};

/** Over next week's days: how many drafts, with Accept all and Dismiss */
export const DraftBanner = ({
  count,
  goalName,
  onAcceptAll,
  onDismiss,
}: {
  count: number;
  /** Set when a goal draft is in the list */
  goalName: string | null;
  onAcceptAll: () => void;
  onDismiss: () => void;
}) => (
  <View className="gap-1 p-3.5 mb-2 rounded-[16px] bg-[#1d2a3d]">
    <P className="text-[15px] text-white" fontFamily="Rubik-Medium">
      Next week drafted from last week
    </P>
    <P className="text-[13px] text-[#9fb3cc]">
      {`${count} ${count === 1 ? "session" : "sessions"} on the same days${
        goalName ? `, plus 1 for your goal (${goalName})` : ""
      }. Tap one to move or drop it.`}
    </P>
    <View className="flex-row gap-2 mt-2">
      <View className="flex-1">
        <RealButton size="pillSm" title="Accept all" onPress={onAcceptAll} />
      </View>
      <View className="flex-1">
        <RealButton size="pillSm" variant="neutral" title="Dismiss" onPress={onDismiss} />
      </View>
    </View>
  </View>
);

/** A draft in its day row: a dashed outline with the routine's colour edge */
export const DraftCard = ({ draft, onPress }: { draft: WeekDraft; onPress: () => void }) => (
  <View className="gap-1">
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Draft: ${draft.preset.title} at ${format(draft.start, "HH:mm")}`}
      onPress={onPress}
      className="flex-row items-center gap-3 px-3 py-3 rounded-[14px] active:opacity-70"
      style={{ borderWidth: 2, borderStyle: "dashed", borderColor: draft.preset.color }}
    >
      <View className="w-1.5 h-6 rounded-full" style={{ backgroundColor: draft.preset.color }} />
      <P className="flex-1 text-[16px] text-[#E5E5E7]" fontFamily="Rubik-Medium" numberOfLines={1}>
        {draft.preset.title}
      </P>
      <P className="text-[13px] text-[#8e8e93]">{`${format(draft.start, "HH:mm")} · draft`}</P>
    </Pressable>
    {draft.goal && (
      <P className="pl-1 text-[12px] text-[#f5c26b]">{`★ For your goal: ${goalLine(draft.goal)}`}</P>
    )}
  </View>
);

/** On a draft's tap: Accept, Move to another day of the week, Swap to mobility, or Drop */
export const DraftSheet = ({
  draft,
  days,
  onAccept,
  onDrop,
  onClose,
}: {
  draft: WeekDraft;
  days: Date[];
  /** Plans it, on another day or as another routine when given */
  onAccept: (change?: { day?: Date; mobility?: (typeof MOBILITY_ROUTINES)[number] }) => void;
  onDrop: () => void;
  onClose: () => void;
}) => {
  const [mode, setMode] = useState<"main" | "move" | "swap">("main");
  // A mobility routine's draft has nothing to swap to
  const isMobility = MOBILITY_ROUTINES.some(r => mobilityTitle(r) === draft.preset.title);
  return (
    <Sheet visible onClose={onClose}>
      <View className="gap-3 pb-4">
        <View className="gap-0.5">
          <P className="text-[20px] text-white" fontFamily="Rubik-SemiBold">
            {`${draft.preset.title} · ${format(draft.start, "EEE d, HH:mm")}`}
          </P>
          <P className="text-[14px] text-[#a1a1a6]">
            {draft.goal
              ? `Draft for your goal: ${goalLine(draft.goal)}`
              : draft.sourceStart
                ? `Draft, copied from ${format(draft.sourceStart, "EEEE d MMM")}`
                : ""}
          </P>
        </View>
        {mode === "main" && (
          <>
            <RealButton icon="check" title="Accept" onPress={() => onAccept()} />
            <RealButton
              icon="calendar"
              variant="neutral"
              title="Move to another day"
              onPress={() => setMode("move")}
            />
            {!isMobility && (
              <RealButton
                icon="swap"
                variant="neutral"
                title="Swap to mobility"
                onPress={() => setMode("swap")}
              />
            )}
            <RealButton icon="trash" variant="danger" title="Drop" onPress={onDrop} />
          </>
        )}
        {mode === "move" && (
          <>
            <P className="text-[14px] text-[#a1a1a6]">Plan it on</P>
            <View className="flex-row flex-wrap gap-2">
              {days
                .filter(d => !isSameDay(d, draft.start))
                .map(d => (
                  <RealChip
                    key={d.toISOString()}
                    label={format(d, "EEE d")}
                    onPress={() => onAccept({ day: d })}
                  />
                ))}
            </View>
          </>
        )}
        {mode === "swap" && (
          <>
            <P className="text-[14px] text-[#a1a1a6]">Plan a mobility routine instead</P>
            <View className="flex-row flex-wrap gap-2">
              {MOBILITY_ROUTINES.map(r => (
                <RealChip key={r.key} label={r.title} onPress={() => onAccept({ mobility: r })} />
              ))}
            </View>
          </>
        )}
      </View>
    </Sheet>
  );
};

/** Moves a draft to `day`, keeping its time of day and length */
const onDay = (draft: WeekDraft, day: Date) => {
  const at = (d: Date) =>
    set(day, { hours: d.getHours(), minutes: d.getMinutes(), seconds: 0, milliseconds: 0 });
  const start = at(draft.start);
  return { start, end: new Date(start.getTime() + (draft.end.getTime() - draft.start.getTime())) };
};

/**
 * Everything the week page needs for its drafts: the list, the banner's and sheet's actions, and
 * which draft's sheet is open.
 */
export const useDraftActions = (weekStart: Date) => {
  const { setPresets, reloadEvents } = useEvent();
  const { drafts, goalName, week, reload, dismiss } = useWeekDrafts(weekStart);
  const [open, setOpen] = useState<WeekDraft | null>(null);

  const acceptAll = async () => {
    await planDrafts(drafts);
    // Stored once it's planned, so a failed insert doesn't lose it for the week
    if (drafts.some(d => d.goal)) dropWeekDraft(week, GOAL_DRAFT_KEY);
    reloadEvents();
  };
  const dismissAll = () => {
    dismissWeekDrafts(week);
    dismiss();
  };
  const accept = async (
    draft: WeekDraft,
    change?: { day?: Date; mobility?: (typeof MOBILITY_ROUTINES)[number] }
  ) => {
    setOpen(null);
    const preset = change?.mobility ? await ensureMobilityPreset(change.mobility) : draft.preset;
    if (change?.mobility) setPresets(await loadPresets());
    const when = change?.day ? onDay(draft, change.day) : { start: draft.start, end: draft.end };
    await planDrafts([{ ...when, preset }]);
    // A moved draft leaves its own day free: it isn't offered there again. A goal draft, once
    // planned however, doesn't come back this week
    if (change?.day || draft.goal) dropWeekDraft(week, draft.key);
    reloadEvents();
  };
  const drop = (draft: WeekDraft) => {
    setOpen(null);
    dropWeekDraft(week, draft.key);
    reload();
  };
  return { drafts, goalName, open, setOpen, acceptAll, dismissAll, accept, drop };
};
