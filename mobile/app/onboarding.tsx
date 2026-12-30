import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { BackHandler, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import Animated, { Easing, FadeInDown } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { P } from "../src/components/P";
import { GoalOptions } from "../src/components/onboarding/GoalOptions";
import { LevelOptions } from "../src/components/onboarding/LevelOptions";
import { IconTile } from "../src/components/onboarding/OptionCard";
import { PlaceFields } from "../src/components/onboarding/PlaceFields";
import { StepBar } from "../src/components/onboarding/StepBar";
import { WelcomeCards } from "../src/components/onboarding/WelcomeCards";
import { Decrypt } from "../src/components/ui/Decrypt";
import { Icon, type IconName } from "../src/components/ui/Icon";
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
import { addGlutesStarter } from "../src/db/glutesStarter";
import { markOnboardingDone } from "../src/settings/onboarding";
import { getPlace, setLevel, setPlace } from "../src/settings/profile";
import { getTrainingGoal, setTrainingGoal } from "../src/settings/trainingGoal";

// What the app sends, as Settings' Notifications section lists them
const NUDGES: { text: string; icon: IconName; color: string }[] = [
  { text: "A daily summary of what's planned", icon: "calendar", color: "#FF453A" },
  { text: "A reminder when a planned workout hasn't started", icon: "clock", color: "#0A84FF" },
  { text: "The next workout on a free day", icon: "barbell", color: "#FF9F0A" },
  {
    text: "A weigh-in reminder on Mondays (change the days in Settings)",
    icon: "scale",
    color: "#8E8E93",
  },
];

const HEADLINE = "Plan, log and balance your training";
// Welcome's beats: the cards deal, the headline decrypts, then the rest fades up
const DECRYPT_AT = 900;
const DECRYPT_MS = 1000;
// A pick that moves on waits this long, so its tick and glint play first
const PICK_MS = 450;
const fadeUp = (delay: number) =>
  FadeInDown.duration(280).delay(delay).easing(Easing.out(Easing.cubic));

// Saved as each answer is given, so a flow killed halfway keeps them
const persist = (s: Save) => {
  if (s.kind === "level") setLevel(s.level);
  else if (s.kind === "place") setPlace(s.place);
  else setTrainingGoal(s.goal);
};

const Title = ({ children }: { children: string }) => (
  <P className="text-[28px] leading-[34px]" fontFamily="Rubik-Bold">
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
  const { width } = useWindowDimensions();
  // A level or Gym just tapped, shown picked until the flow moves on
  const [pending, setPending] = useState<FlowAction | null>(null);
  const run = (a: FlowAction) => {
    const r = advance(flow, a);
    if (r.save) persist(r.save);
    setFlow(r.flow);
  };

  useEffect(() => {
    if (!pending) return;
    const id = setTimeout(() => {
      const r = advance(flow, pending);
      if (r.save) persist(r.save);
      setFlow(r.flow);
      setPending(null);
    }, PICK_MS);
    return () => clearTimeout(id);
  }, [pending, flow]);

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
    // A saved Glutes pick (not a Skip) fills the empty Legs workout; the goal sheet later never does
    if (getTrainingGoal().goals.includes("glutes"))
      addGlutesStarter(getPlace()?.place ?? null).catch(e =>
        console.warn("Onboarding: glutes starter failed", e)
      );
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
        <View className="flex-row items-center gap-4 px-5 min-h-[48px]">
          <StepBar at={q} of={QUESTIONS.length} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip this question"
            onPress={() => run({ type: "next" })}
            disabled={asking || !!pending}
            hitSlop={12}
            className="active:opacity-70"
          >
            <P className="text-[16px] text-[#a1a1a6]">Skip</P>
          </Pressable>
        </View>
      )}
      {flow.step === "welcome" ? (
        <View className="flex-1 px-6 pt-4 pb-6">
          <View className="flex-1 justify-center">
            <WelcomeCards width={width - 48} />
          </View>
          <View className="gap-8">
            <View className="gap-3">
              <Decrypt
                text={HEADLINE}
                size={32}
                lineHeight={38}
                fontFamily="Rubik-Bold"
                delay={DECRYPT_AT}
                duration={DECRYPT_MS}
              />
              <Animated.View entering={fadeUp(DECRYPT_AT + DECRYPT_MS)}>
                <P className="text-[17px] text-[#a1a1a6]">
                  Bodyweight or gym, beginner or advanced.
                </P>
              </Animated.View>
            </View>
            <Animated.View className="gap-3" entering={fadeUp(DECRYPT_AT + DECRYPT_MS + 150)}>
              <RealButton title="Get started" onPress={() => run({ type: "next" })} />
              <P className="text-[13px] text-center text-[#8e8e93]">4 quick questions · skip any</P>
            </Animated.View>
          </View>
        </View>
      ) : (
        <ScrollView contentContainerClassName="flex-grow gap-6 px-5 pt-6 pb-8">
          {flow.step === "level" && (
            <>
              <Title>How much have you trained?</Title>
              <LevelOptions
                value={pending?.type === "level" ? pending.level : flow.level}
                onPick={level => !pending && setPending({ type: "level", level })}
              />
              <P className="text-[13px] text-center text-[#8e8e93]">
                Change it any time in Settings
              </P>
            </>
          )}
          {flow.step === "place" && (
            <>
              <Title>Where do you train?</Title>
              <PlaceFields
                place={pending?.type === "place" ? pending.place : flow.place}
                gear={flow.gear}
                onPlace={place =>
                  place === "gym"
                    ? !pending && setPending({ type: "place", place })
                    : run({ type: "place", place })
                }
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
              {/* None fit: the same as Skip, which leaves the goal at Full body */}
              <RealButton
                title={flow.goals.length ? "Next" : "Skip, train full body"}
                variant={flow.goals.length ? "primary" : "neutral"}
                disabled={asking || !!pending}
                onPress={() => run({ type: flow.goals.length ? "goalNext" : "next" })}
              />
            </>
          )}
          {flow.step === "notify" && (
            <>
              <View className="gap-5">
                <View
                  className="items-center justify-center"
                  style={{
                    width: 84,
                    height: 84,
                    borderRadius: 26,
                    backgroundColor: "#FFD60A",
                    borderBottomWidth: 0,
                    boxShadow: "0px 6px 0px #a37f00, 0px 10px 24px rgba(255, 214, 10, 0.3)",
                  }}
                >
                  <Icon name="bell" size={48} color="#1c1c1e" />
                </View>
                <Title>Want a nudge?</Title>
              </View>
              <View className="gap-3.5">
                {NUDGES.map(n => (
                  <View key={n.text} className="flex-row items-center gap-3">
                    <IconTile icon={n.icon} color={n.color} size={40} />
                    <P className="flex-1 text-[16px] text-[#d1d1d6]">{n.text}</P>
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
