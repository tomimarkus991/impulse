import React, { useState } from "react";
import { View } from "react-native";
import { formatPause } from "../../workout/pauseSummary";
import type { RewarmPick, RewarmSize } from "../../workout/rewarm";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet, SheetScrollView } from "../ui/Sheet";
import { SlidingTabs } from "../ui/SlidingTabs";
import { ReadinessPicker } from "./ReadinessCard";

const MAIN_ORANGE = "#FF9F0A";
const SPOT_RED = "#ff6961";

const SIZES: { value: RewarmSize; label: string }[] = [
  { value: "none", label: "None" },
  { value: "short", label: "Short" },
  { value: "full", label: "Full" },
];

export type WelcomeBackDrill = { exerciseId: string; name: string; target: string };

export type WelcomeBackProps = {
  pauseMs: number;
  left: { id: string; name: string; section: string }[];
  /** rewarmPick's answer; "finish" shows only Finish workout / Close */
  pick: RewarmPick;
  /** The drills for each size, already filtered to the library */
  drillsFor: (size: RewarmSize) => WelcomeBackDrill[];
  /** "knee" for each spot whose drills went in again on resume */
  spots: string[];
  readiness: number | null;
  onReadiness: (value: number) => void;
  onAdd: (size: RewarmSize) => void;
  onFinish: () => void;
  onClose: () => void;
};

const Label = ({ children }: { children: string }) => (
  <P className="mt-4 mb-1.5 text-[13px] uppercase tracking-wider text-[#8e8e93]">{children}</P>
);

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Coming back after a pause of an hour or more (pause-resume spec §1): what is left, a warm-up
 * sized to the pause and to it (None / Short / Full, the pick first), the spot drills that went
 * in again, and "How do you feel now?".
 */
export const WelcomeBackSheet = ({
  pauseMs,
  left,
  pick,
  drillsFor,
  spots,
  readiness,
  onReadiness,
  onAdd,
  onFinish,
  onClose,
}: WelcomeBackProps) => {
  const [size, setSize] = useState<RewarmSize>(pick === "finish" ? "none" : pick);
  const drills = drillsFor(size);
  const n = drills.length;
  return (
    <Sheet visible onClose={onClose} tall>
      <SheetScrollView>
        <P className="text-xl" fontFamily="Rubik-SemiBold">
          Welcome back
        </P>
        <P className="text-[15px] text-[#a1a1a6]">Paused {formatPause(pauseMs)}</P>

        {pick === "finish" ? (
          <>
            <P className="mt-4 text-[15px]">Nothing left to do.</P>
            <View className="gap-2 mt-4">
              <RealButton variant="success" title="Finish workout" onPress={onFinish} />
              <RealButton variant="neutral" title="Close" onPress={onClose} />
            </View>
          </>
        ) : (
          <>
            <Label>Left to do</Label>
            <View className="flex-row flex-wrap gap-1.5">
              {left.map(r => {
                const main = r.section === "main";
                return (
                  <View
                    key={r.id}
                    className="px-2.5 py-1 rounded-full bg-[#2c2c2b]"
                    style={{ borderWidth: 1, borderColor: main ? MAIN_ORANGE : "transparent" }}
                  >
                    <P
                      className="text-[13px]"
                      fontFamily="Rubik-Medium"
                      style={{ color: main ? MAIN_ORANGE : "#c7c7cc" }}
                    >
                      {r.name}
                    </P>
                  </View>
                );
              })}
            </View>

            <Label>Warm up again</Label>
            <SlidingTabs options={SIZES} value={size} onChange={setSize} />
            {drills.map(d => (
              <View
                key={d.exerciseId}
                className="flex-row justify-between py-2 border-b border-[#2c2c2b]"
              >
                <P className="flex-1 text-[15px]" numberOfLines={1}>
                  {d.name}
                </P>
                <P className="text-[15px] text-[#a1a1a6]">{d.target}</P>
              </View>
            ))}

            {spots.map(spot => (
              <View
                key={spot}
                className="mt-3 px-3 py-2 rounded-[8px]"
                style={{
                  borderLeftWidth: 3,
                  borderLeftColor: SPOT_RED,
                  backgroundColor: "rgba(255,105,97,0.08)",
                }}
              >
                <P className="text-[14px]" style={{ color: "#ffb3ae" }}>
                  {capital(spot)}: spot warm-up added again
                </P>
              </View>
            ))}

            <Label>How do you feel now?</Label>
            <ReadinessPicker value={readiness} onPick={onReadiness} />

            <View className="gap-2 mt-5">
              {n > 0 ? (
                <RealButton
                  variant="success"
                  title={`Add ${n} ${n === 1 ? "drill" : "drills"}`}
                  onPress={() => onAdd(size)}
                />
              ) : (
                <RealButton variant="success" title="Continue" onPress={onClose} />
              )}
              {n > 0 && <RealButton variant="neutral" title="Skip warm-up" onPress={onClose} />}
            </View>
          </>
        )}
      </SheetScrollView>
    </Sheet>
  );
};
