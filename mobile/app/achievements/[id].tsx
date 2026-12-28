import { format } from "date-fns";
import { router, useLocalSearchParams } from "expo-router";
import React, { useRef, useState } from "react";
import * as Sharing from "expo-sharing";
import { Modal, Pressable, ScrollView, View, type ViewInstance } from "react-native";
import { captureRef } from "react-native-view-shot";
import { useCanvasRef } from "@shopify/react-native-skia";
import { SafeAreaView } from "react-native-safe-area-context";
import { momentOf } from "../../src/achievements/celebrate";
import { KIND_TITLE, levelOrdinal } from "../../src/achievements/grid";
import { LEVEL_NAME, ordinal } from "../../src/achievements/levels";
import { uncountedBest } from "../../src/achievements/goals";
import { archiveGoal } from "../../src/db/goals";
import { P } from "../../src/components/P";
import { CardMoment } from "../../src/components/achievements/CardMoment";
import { BadgeCard } from "../../src/components/badges/BadgeCard";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { useAchievements } from "../../src/hooks/useAchievements";
import { amountText } from "../../src/workout/goalProgress";
import { laddersFor } from "../../src/workout/progressions";

const day = (iso: string) => format(new Date(iso), "d MMM yyyy");

/** `badgeId`: the step's own badge, which the row opens (none for the badge on screen). */
type Step = { name: string; date: string | null; via?: string; badgeId?: string };

const StepRow = ({ name, date, via, badgeId }: Step) => (
  <Pressable
    accessibilityRole={badgeId ? "button" : undefined}
    disabled={!badgeId}
    onPress={() =>
      badgeId && router.push({ pathname: "/achievements/[id]", params: { id: badgeId } })
    }
    className="flex-row items-center justify-between py-2.5 border-b border-[#2c2c2b]"
  >
    <P className="text-[15px] flex-1" numberOfLines={1}>{`${date || via ? "✓" : "○"}  ${name}`}</P>
    <P className="text-[13px] text-[#8e8e93]">
      {date ? day(date) : via ? `via ${via}` : "not yet"}
    </P>
    <P className="text-[15px] text-[#8e8e93] w-4 text-right">{badgeId ? "›" : ""}</P>
  </Pressable>
);

/** Captures a finished badge's card, name and date as one picture, then opens the share sheet. */
const capture = (view: ViewInstance | null) =>
  view
    ? captureRef(view, { format: "png", result: "tmpfile" })
    : Promise.reject(new Error("No view"));
const share = (uri: string) =>
  Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Share badge" });

/** Steps come easiest first: one not logged itself is done via the hardest step logged above it. */
const withVia = (steps: Step[]): Step[] => {
  let harder: string | undefined;
  return steps
    .slice()
    .reverse()
    .map(s => {
      if (s.date) {
        harder ??= s.name;
        return s;
      }
      return { ...s, via: harder };
    })
    .reverse();
};

export default function BadgeScreen() {
  const { id, celebrate } = useLocalSearchParams<{ id: string; celebrate?: string }>();
  const data = useAchievements();
  // A second tap would go back twice
  const deleting = useRef(false);
  const shot = useRef<ViewInstance>(null);
  const canvas = useCanvasRef();
  // While sharing: the card's frame as a still image, and the picture's name and date showing
  const [frozen, setFrozen] = useState<string | null>(null);
  const startShare = async () => {
    if (frozen || !canvas.current) return;
    try {
      const frame = await canvas.current.makeImageSnapshotAsync();
      setFrozen(`data:image/png;base64,${frame.encodeToBase64()}`);
    } catch (e) {
      console.warn("Badge failed to snapshot", e);
    }
  };
  // The still image has drawn: capture, then bring the live card back
  const onFrozen = () =>
    requestAnimationFrame(() => {
      capture(shot.current)
        .finally(() => setFrozen(null))
        .then(share)
        .catch(e => console.warn("Badge failed to share", e));
    });
  // Dev only: `?celebrate=1` plays the badge's moment, to check it without waiting a week
  const [preview, setPreview] = useState(__DEV__ && celebrate === "1");
  const state = data?.states.find(s => s.badge.id === id);
  if (!data || !state) return <SafeAreaView className="flex-1 bg-background" />;
  const { badge } = state;
  const src = badge.source;
  const exerciseId =
    src.type === "skill" || src.type === "track" || src.type === "goal" ? src.exerciseId : null;
  const exercise = exerciseId ? data.exercises.find(e => e.id === exerciseId) : null;
  const firstSet = (exId: string) => data.sets.find(s => s.exerciseId === exId)?.startedAt ?? null;

  let steps: Step[] = [];
  if (src.type === "skill" && exercise) {
    const goal = data.exercises.find(e => e.id === badge.ladder?.goalId);
    const ladder = goal
      ? laddersFor(goal, data.exercises).find(l => l.goal.id === goal.id)
      : undefined;
    const badgeOf = (exId: string) =>
      data.states.find(s => s.badge.source.type === "skill" && s.badge.source.exerciseId === exId)
        ?.badge.id;
    steps = withVia(
      (ladder?.steps ?? []).map(e => {
        const own = badgeOf(e.id);
        return { name: e.name, date: firstSet(e.id), badgeId: own === badge.id ? undefined : own };
      })
    );
  } else if (badge.group) {
    steps = data.states
      .filter(s => s.badge.group === badge.group)
      .map(s => ({
        name: s.badge.name,
        date: s.unlockedAt,
        badgeId: s.badge.id === badge.id ? undefined : s.badge.id,
      }));
  }

  // A goal's best from before it was made: the badge skips it, so say why it reads 0 here
  const before =
    src.type === "goal" && !state.unlockedAt
      ? uncountedBest(src, src.createdAt, data.sets.filter(s => s.exerciseId === src.exerciseId), data.bands)
      : null;
  const beforeLine =
    src.type === "goal" && before != null
      ? `Your best: ${amountText(src, before)} · sets from ${format(new Date(src.createdAt), "d MMM")} count`
      : null;

  const n = levelOrdinal(data.states, state);
  const { ladder: step } = badge;
  const levelLine = [
    n != null ? `Your ${ordinal(n)} ${LEVEL_NAME[badge.level]} badge` : null,
    step && step.step < step.of
      ? `Step ${step.step} of ${step.of} on the ${step.goalName} ladder`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const moment = momentOf(badge.level);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      {preview ? (
        <Modal
          transparent
          statusBarTranslucent
          animationType="none"
          onRequestClose={() => setPreview(false)}
        >
          <CardMoment
            state={state}
            moment={moment === "line" ? "card" : moment}
            onDone={() => setPreview(false)}
          />
        </Modal>
      ) : null}
      <ScreenHeader title={badge.name} />
      <ScrollView contentContainerClassName="px-4 pb-10 items-stretch">
        {/* What Share captures: the card, the name and the date on the screen's background */}
        <View ref={shot} collapsable={false} className="items-center py-4 bg-background">
          <BadgeCard
            state={state}
            size="large"
            width={240}
            canvasRef={canvas}
            frozen={frozen}
            onFrozen={onFrozen}
          />
          {frozen && state.unlockedAt ? (
            <View className="items-center mt-3">
              <P className="text-[17px]" fontFamily="Rubik-Bold">
                {badge.name}
              </P>
              <P className="text-[13px] text-[#8e8e93] mt-0.5">{day(state.unlockedAt)}</P>
            </View>
          ) : null}
        </View>
        {state.unlockedAt ? (
          <Pressable
            accessibilityRole="button"
            className="self-center mb-4 px-5 py-2.5 rounded-full bg-[#2c2c2b] active:opacity-70"
            onPress={startShare}
          >
            <P className="text-[15px]" fontFamily="Rubik-Medium" style={{ color: "#0A84FF" }}>
              Share card
            </P>
          </Pressable>
        ) : null}
        <P
          className="text-[13px] text-[#8e8e93] text-center uppercase"
          style={{ letterSpacing: 0.8 }}
        >
          {`${KIND_TITLE[badge.kind]} · ${LEVEL_NAME[badge.level]}`}
        </P>
        {levelLine ? (
          <P className="text-[13px] text-[#8e8e93] text-center mt-1">{levelLine}</P>
        ) : null}
        <P className="text-[16px] text-center mt-2">{badge.rule}</P>
        {state.unlockedAt ? (
          <P
            className="text-[15px] text-center mt-3"
            style={{ color: "#FFD60A" }}
          >{`Unlocked ${day(state.unlockedAt)}`}</P>
        ) : null}
        {state.shinyAt ? (
          <P className="text-[15px] text-center mt-1" style={{ color: "#FFE680" }}>
            {`★ Shiny · ${day(state.shinyAt)}`}
          </P>
        ) : null}
        {state.unlockedAt ? null : (
          <View className="mt-4">
            <View className="h-2 rounded-full bg-[#2c2c2b] overflow-hidden">
              <View
                style={{
                  width: `${Math.round(state.progress * 100)}%`,
                  backgroundColor: "#FFD60A",
                }}
                className="h-2"
              />
            </View>
            <P className="text-[13px] text-[#8e8e93] text-center mt-2">{state.label}</P>
            {beforeLine ? (
              <P className="text-[13px] text-[#8e8e93] text-center mt-1">{beforeLine}</P>
            ) : null}
          </View>
        )}
        {steps.length > 0 && (
          <View className="mt-6">
            {steps.map(s => (
              <StepRow key={s.name} {...s} />
            ))}
          </View>
        )}
        {exercise && (
          <Pressable
            accessibilityRole="button"
            className="mt-6 py-3"
            onPress={() =>
              router.push({
                pathname: "/progress/[exerciseId]",
                params: { exerciseId: exercise.id },
              })
            }
          >
            <P
              className="text-[15px] text-center"
              style={{ color: "#0A84FF" }}
            >{`Open ${exercise.name} progress ›`}</P>
          </Pressable>
        )}
        {src.type === "goal" && (
          <Pressable
            accessibilityRole="button"
            className="mt-2 py-3"
            onPress={() => {
              if (deleting.current) return;
              deleting.current = true;
              archiveGoal(src.goalId)
                .then(() => router.back())
                .catch(e => {
                  deleting.current = false;
                  console.warn("Goal failed to delete", e);
                });
            }}
          >
            <P className="text-[15px] text-center" style={{ color: "#FF453A" }}>
              Delete goal
            </P>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
