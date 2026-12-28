import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import type { SessionExercise } from "../../db/workoutSession";
import { toDraft } from "../../db/workoutSession";
import {
  elapsedSec,
  formatClock,
  formatDuration,
  formatStart,
  STARTED_AGO_MIN,
  startAtTime,
  type ActivityClock,
} from "../../workout/activityClock";
import { formatRun } from "../../workout/run";
import type { SetDraft } from "../../workout/types";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { ClockSheet } from "../ui/ClockSheet";
import { RealButton } from "../ui/RealButton";
import { LivingFace } from "../ui/LivingFace";

export const ACTIVITY_GREEN = "#30D158";
const END_PINK = "#FF375F";

/**
 * A duration or distance exercise's body on its card, in place of set rows: Start, then a running
 * clock with Pause and End, then the logged time (or run), which opens its editor. Under Start,
 * "Forgot to start?" opens start times in the past; picking one turns Start into
 * "Start from 20:39".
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
  /** `startedAt` when the start time was set by hand */
  onStart: (startedAt?: number) => void;
  onPause: () => void;
  onResume: () => void;
  onEnd: () => void;
  /** Tap the logged time: its set opens in the editor */
  onEdit: (setId: string, draft: SetDraft) => void;
}) => {
  const name = we.exercise.name.toLowerCase();
  const logged = we.sets.find(s => !s.warmup && !s.skipped);
  const [now, setNow] = useState(Date.now);
  const [forgotOpen, setForgotOpen] = useState(false);
  /** The picked start: minutes ago, or a time from At… */
  const [startPick, setStartPick] = useState<{ ago: number } | { at: number } | null>(null);
  const [pickingTime, setPickingTime] = useState(false);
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

  if (!clock) {
    // Minutes ago count back from the tap on Start, so a slow pick doesn't shift the time
    const startedAt = (at: number) =>
      startPick == null
        ? undefined
        : "ago" in startPick
          ? at - startPick.ago * 60_000
          : startPick.at;
    const shownStart = startedAt(now);
    return (
      <View className="gap-3">
        <RealButton
          color={ACTIVITY_GREEN}
          icon="play"
          title={shownStart != null ? `Start from ${formatStart(shownStart)}` : `Start ${name}`}
          onPress={() => onStart(startedAt(Date.now()))}
        />
        <RealButton
          variant="outline"
          title="Forgot to start? Set the start time"
          onPress={() => {
            setNow(Date.now());
            setForgotOpen(o => !o);
          }}
        />
        {forgotOpen && (
          <P className="text-[13px] text-[#a1a1a6] text-center -mb-1">
            How long ago did you start?
          </P>
        )}
        {forgotOpen && (
          <View className="flex-row gap-2">
            {STARTED_AGO_MIN.map(min => {
              const on = startPick != null && "ago" in startPick && startPick.ago === min;
              return (
                <StartChip
                  key={min}
                  label={`${min} min`}
                  a11y={`${min} minutes ago`}
                  on={on}
                  onPress={() => {
                    setNow(Date.now());
                    setStartPick(on ? null : { ago: min });
                  }}
                />
              );
            })}
            <StartChip
              label={startPick != null && "at" in startPick ? formatStart(startPick.at) : "At…"}
              on={startPick != null && "at" in startPick}
              onPress={() => setPickingTime(true)}
            />
          </View>
        )}
        {pickingTime && (
          <ClockSheet
            title="Started at"
            value={(() => {
              const d = new Date(shownStart ?? now);
              return { hour: d.getHours(), minute: d.getMinutes() };
            })()}
            onClose={() => setPickingTime(false)}
            onSave={({ hour, minute }) => {
              setPickingTime(false);
              setNow(Date.now());
              const picked = new Date();
              picked.setHours(hour, minute, 0, 0);
              setStartPick({ at: startAtTime(picked, Date.now()) });
            }}
          />
        )}
      </View>
    );
  }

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

/** One start-time choice under "Forgot to start?"; blue when picked */
const StartChip = ({
  label,
  a11y,
  on,
  onPress,
}: {
  label: string;
  a11y?: string;
  on: boolean;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={a11y ?? label}
    accessibilityState={{ selected: on }}
    onPress={onPress}
    className={`flex-1 h-10 rounded-[10px] items-center justify-center overflow-hidden active:opacity-70 ${
      on ? "bg-[#0A84FF]" : "bg-[#2c2c2b]"
    }`}
  >
    {on && <LivingFace radius={10} scale={0.7} />}
    <P className="text-[13px] text-white" fontFamily="Rubik-SemiBold" numberOfLines={1}>
      {label}
    </P>
  </Pressable>
);
