import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

export type ActiveWorkoutChoice = "open" | "discard" | "cancel";

type Ask = { setCount: number; resolve: (choice: ActiveWorkoutChoice) => void };

// One host at the root shows the question; callers await it like they did the system dialog
let show: ((ask: Ask) => void) | null = null;

/** Asks what to do with the running workout before another starts. Resolves "cancel" without a host. */
export const askAboutActiveWorkout = (setCount: number) =>
  new Promise<ActiveWorkoutChoice>(resolve =>
    show ? show({ setCount, resolve }) : resolve("cancel")
  );

/** Mounted once at the app root, after the screens, so its sheet opens above them. */
export const ActiveWorkoutPromptHost = () => {
  const [ask, setAsk] = useState<Ask | null>(null);

  useEffect(() => {
    show = setAsk;
    return () => {
      show = null;
    };
  }, []);

  if (!ask) return null;
  const answer = (choice: ActiveWorkoutChoice) => {
    setAsk(null);
    ask.resolve(choice);
  };
  const logged =
    ask.setCount === 0
      ? "Nothing is logged in it yet."
      : `It has ${ask.setCount} logged ${ask.setCount === 1 ? "set" : "sets"}.`;

  return (
    <Sheet visible onClose={() => answer("cancel")}>
      <View className="gap-1">
        <P className="text-xl" fontFamily="Rubik-SemiBold">
          A workout is still running
        </P>
        <P className="text-[15px] text-[#a1a1a6]">
          {`${logged} Open it to finish it, or discard it to start this one. Its calendar event stays.`}
        </P>
      </View>
      <RealButton variant="primary" title="Open running workout" onPress={() => answer("open")} />
      <RealButton
        variant="danger"
        icon="trash-outline"
        title={
          ask.setCount === 0 ? "Cancel it and start this one" : "Discard it and start this one"
        }
        onPress={() => answer("discard")}
      />
      <RealButton variant="neutral" title="Never mind" onPress={() => answer("cancel")} />
    </Sheet>
  );
};
