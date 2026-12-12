import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import type { SessionExercise } from "../../db/workoutSession";
import { toDraft } from "../../db/workoutSession";
import {
  elapsedSec,
  formatClock,
  formatDuration,
  formatStart,
  type ActivityClock,
} from "../../workout/activityClock";
import { formatRun } from "../../workout/run";
import type { SetDraft } from "../../workout/types";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";

export const ACTIVITY_GREEN = "#30D158";
const END_PINK = "#FF375F";

/**
 * A duration or distance exercise's body on its card, in place of set rows: Start, then a running
 * clock with Pause and End, then the logged time (or run), which opens its editor.
 */
export const ActivityPanel = ({
  we,
  clock,
  editable,
  onStart,
  onPause,
  onResume,
  onEnd,
  onEdit,
}: {
  we: SessionExercise;
  /** This exercise's clock while it runs */
  clock: ActivityClock | null;
  editable: boolean;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onEnd: () => void;
  /** Tap the logged time: its set opens in the editor */
  onEdit: (setId: string, draft: SetDraft) => void;
}) => {
  const name = we.exercise.name.toLowerCase();
  const logged = we.sets.find(s => !s.warmup && !s.skipped);
  const [now, setNow] = useState(Date.now);
  const ticking = !!clock && clock.pausedAt == null;
  useEffect(() => {
    if (!ticking) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [ticking]);

  if (logged) {
    const draft = toDraft(logged);
    const seg = draft.segments[0];
    const text =
      we.exercise.kind === "distance"
        ? formatRun(seg ?? { seconds: null })
        : formatDuration(seg?.seconds ?? 0);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${we.exercise.name}, ${text}. Edit`}
        disabled={!editable}
        onPress={() => onEdit(logged.id, draft)}
        className="flex-row items-center gap-2 px-3 h-12 rounded-xl bg-[#2c2c2b] active:opacity-70"
      >
        <Icon name="check-circle" size={22} color={ACTIVITY_GREEN} />
        <P className="flex-1 text-[17px]" fontFamily="Arimo-Bold" numberOfLines={1}>
          {text}
        </P>
        {editable && <Icon name="edit" size={18} color="#8e8e93" />}
      </Pressable>
    );
  }

  if (!editable) return null;

  if (!clock)
    return (
      <RealButton color={ACTIVITY_GREEN} icon="play" title={`Start ${name}`} onPress={onStart} />
    );

  const paused = clock.pausedAt != null;
  return (
    <View className="gap-3">
      <View className="items-center gap-0.5">
        <P
          className="text-[44px] leading-[52px]"
          fontFamily="Rubik-SemiBold"
          style={{ fontVariant: ["tabular-nums"], color: paused ? "#8e8e93" : "#fff" }}
        >
          {formatClock(elapsedSec(clock, now))}
        </P>
        <P className="text-sm text-[#a1a1a6]">
          Started {formatStart(clock.startedAt)} · pauses don't count
        </P>
      </View>
      <View className="flex-row gap-2">
        <RealButton
          className="flex-1"
          variant="neutral"
          icon={paused ? "play" : "pause"}
          title={paused ? "Resume" : "Pause"}
          onPress={paused ? onResume : onPause}
        />
        <RealButton
          className="flex-[1.6]"
          color={END_PINK}
          icon="stop"
          title={`End ${name}`}
          onPress={onEnd}
        />
      </View>
    </View>
  );
};

/** "● Going" under the name of a card whose clock runs, or a grey "● Paused" */
export const GoingLabel = ({ paused = false }: { paused?: boolean }) => {
  const color = paused ? "#8e8e93" : ACTIVITY_GREEN;
  return (
    <View className="flex-row items-center gap-1.5">
      <View className="size-2 rounded-full" style={{ backgroundColor: color }} />
      <P className="text-sm" fontFamily="Rubik-SemiBold" style={{ color }}>
        {paused ? "Paused" : "Going"}
      </P>
    </View>
  );
};
