import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { BackHandler, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { P } from "../src/components/P";
import { GoalOptions } from "../src/components/onboarding/GoalOptions";
import { LevelOptions } from "../src/components/onboarding/LevelOptions";
import { PlaceFields } from "../src/components/onboarding/PlaceFields";
import { Icon } from "../src/components/ui/Icon";
import { RealButton } from "../src/components/ui/RealButton";
import { askNotifications } from "../src/notifications/dailyDigest";
import { rescheduleReminders } from "../src/notifications/rescheduleReminders";
import {
  advance,
  QUESTIONS,
  START,
  type Flow,
  type FlowAction,
  type Save,
} from "../src/onboarding/flow";
import { markOnboardingDone } from "../src/settings/onboarding";
import { setLevel, setPlace } from "../src/settings/profile";
import { setTrainingGoal } from "../src/settings/trainingGoal";

// What the app sends, as Settings' Notifications section lists them
const NUDGES = [
  "A daily summary of what's planned",
  "A reminder when a planned workout hasn't started",
  "The next workout on a free day",
  "A weigh-in reminder on Mondays (change the days in Settings)",
];

// Saved as each answer is given, so a flow killed halfway keeps them
const persist = (s: Save) => {
  if (s.kind === "level") setLevel(s.level);
  else if (s.kind === "place") setPlace(s.place);
  else setTrainingGoal(s.goal);
};

const Title = ({ children }: { children: string }) => (
  <P className="text-[28px] leading-[34px]" fontFamily="Rubik-SemiBold">
    {children}
  </P>
);

/**
 * The first-launch steps (roadmap 9 ①), once on a fresh install before the tabs: welcome, level,
 * where you train, goal and notifications. Leaving the last screen either way marks them done.
 */
export default function OnboardingScreen() {
  const [flow, setFlow] = useState<Flow>(START);
  const [asking, setAsking] = useState(false);
  const run = (a: FlowAction) => {
    const r = advance(flow, a);
    if (r.save) persist(r.save);
    setFlow(r.flow);
  };

  // Back goes to the previous screen; on Welcome it leaves the app as usual
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (flow.step === "welcome") return false;
      // While Android's prompt is up, stay on Notifications so Allow moves on from there
      if (!asking) setFlow(f => advance(f, { type: "back" }).flow);
      return true;
    });
    return () => sub.remove();
  }, [flow.step, asking]);

  useEffect(() => {
    if (flow.step !== "done") return;
    markOnboardingDone();
    router.replace("/");
  }, [flow.step]);

  const allow = async () => {
    setAsking(true);
    try {
      // Android shows its prompt only now, once the user said yes here
      await askNotifications();
      rescheduleReminders();
    } catch (e) {
      console.warn("Failed to ask for notifications", e);
    }
    setFlow(f => (f.step === "notify" ? advance(f, { type: "next" }).flow : f));
  };

  if (flow.step === "done") return <SafeAreaView className="flex-1 bg-background" />;
  const q = QUESTIONS.indexOf(flow.step);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      {q >= 0 && (
        <View className="flex-row items-center justify-center px-5 min-h-[48px]">
          <View
            className="flex-row gap-2"
            accessible
            accessibilityLabel={`Question ${q + 1} of ${QUESTIONS.length}`}
          >
            {QUESTIONS.map((s, i) => (
              <View
                key={s}
                className="size-2 rounded-full"
                style={{ backgroundColor: i <= q ? "#0A84FF" : "#48484a" }}
              />
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip this question"
            onPress={() => run({ type: "next" })}
            disabled={asking}
            hitSlop={12}
            className="absolute right-5 active:opacity-70"
          >
            <P className="text-[16px] text-[#a1a1a6]">Skip</P>
          </Pressable>
        </View>
      )}
      {flow.step === "welcome" ? (
        <View className="flex-1 justify-end gap-10 px-6 pb-6">
          <View className="gap-3">
            <Title>Plan, log and balance your training</Title>
            <P className="text-[17px] text-[#a1a1a6]">
              {"Bodyweight or gym. See what's behind and what to train next."}
            </P>
          </View>
          <View className="gap-3">
            <RealButton title="Get started" onPress={() => run({ type: "next" })} />
            <P className="text-[13px] text-center text-[#8e8e93]">4 quick questions · skip any</P>
          </View>
        </View>
      ) : (
        <ScrollView contentContainerClassName="flex-grow gap-6 px-5 pt-6 pb-8">
          {flow.step === "level" && (
            <>
              <Title>How much have you trained?</Title>
              <LevelOptions value={flow.level} onPick={level => run({ type: "level", level })} />
              <P className="text-[13px] text-center text-[#8e8e93]">
                Change it any time in Settings
              </P>
            </>
          )}
          {flow.step === "place" && (
            <>
              <Title>Where do you train?</Title>
              <PlaceFields
                place={flow.place}
                gear={flow.gear}
                onPlace={place => run({ type: "place", place })}
                onGear={gear => run({ type: "gear", gear })}
              />
              {flow.place && flow.place !== "gym" && (
                <RealButton title="Next" onPress={() => run({ type: "placeNext" })} />
              )}
            </>
          )}
          {flow.step === "goal" && (
            <>
              <View className="gap-1">
                <Title>What are you working toward?</Title>
                <P className="text-[15px] text-[#8e8e93]">Pick one or more</P>
              </View>
              <GoalOptions picked={flow.goals} onToggle={goal => run({ type: "goal", goal })} />
              <RealButton
                title="Next"
                disabled={!flow.goals.length}
                onPress={() => run({ type: "goalNext" })}
              />
            </>
          )}
          {flow.step === "notify" && (
            <>
              <Title>Want a nudge?</Title>
              <View className="gap-3">
                {NUDGES.map(n => (
                  <View key={n} className="flex-row items-center gap-3">
                    <Icon name="bell" size={18} />
                    <P className="flex-1 text-[16px] text-[#d1d1d6]">{n}</P>
                  </View>
                ))}
              </View>
              <View className="gap-3 mt-auto">
                <RealButton
                  title="Allow notifications"
                  icon="bell"
                  disabled={asking}
                  onPress={allow}
                />
                <RealButton
                  variant="neutral"
                  title="Not now"
                  disabled={asking}
                  onPress={() => run({ type: "next" })}
                />
              </View>
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
