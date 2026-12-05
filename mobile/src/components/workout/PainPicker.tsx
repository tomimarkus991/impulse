import React, { useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, View } from "react-native";
import type { PainEntry } from "../../workout/pain";
import { painSpotLabel, TAG_COLOR, type PainSpot } from "../../workout/setTags";
import { BODY_HEIGHT, BODY_WIDTH, BACK, FRONT } from "../exercises/bodyPaths";
import { Figure } from "../exercises/BodyMap";
import { P } from "../P";
import { SlidingTabs } from "../ui/SlidingTabs";

type Mode = "muscles" | "joints";

const GAP = 16;
const MAX_HEIGHT = 300;
const NONE: never[] = [];

/**
 * The person's sides at a figure's edges, above and below it (with the view's name in between
 * below): the front faces you, so it flips
 */
const Sides = ({ label, flipped }: { label?: string; flipped: boolean }) => (
  <View className="flex-row items-center justify-between self-stretch px-3">
    <P className="text-[17px] text-[#c7c7cc]" fontFamily="Rubik-Bold">
      {flipped ? "R" : "L"}
    </P>
    {label != null && <P className="text-[12px] text-[#8e8e93]">{label}</P>}
    <P className="text-[17px] text-[#c7c7cc]" fontFamily="Rubik-Bold">
      {flipped ? "L" : "R"}
    </P>
  </View>
);

/** 1–10 in a row; the picked one is filled with the pain colour */
const ScoreRow = ({ value, onChange }: { value: number; onChange: (n: number) => void }) => (
  <View className="flex-row gap-1 mt-2">
    {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
      <Pressable
        key={n}
        accessibilityRole="radio"
        accessibilityState={{ selected: n === value }}
        accessibilityLabel={`Pain ${n} of 10`}
        onPress={() => onChange(n)}
        className="flex-1 h-8 items-center justify-center rounded-[7px]"
        style={{ backgroundColor: n === value ? TAG_COLOR.pain : "#383837" }}
      >
        <P
          className="text-[13px]"
          fontFamily="Rubik-SemiBold"
          style={{ color: n === value ? "#111" : "#8e8e93" }}
        >
          {n}
        </P>
      </Pressable>
    ))}
  </View>
);

/**
 * Where it hurt, picked on the body: front and back side by side, muscles or joints. Each side of
 * a muscle or joint is its own spot; the picked spots show under the body and tap off there too.
 * Without scores it picks spots that don't hurt (protecting one, one that feels off).
 */
export const PainPicker = ({
  spots,
  onPick,
  onScore,
  scores = true,
  hint,
}: {
  spots: PainEntry[];
  onPick: (spot: PainSpot) => void;
  onScore: (spot: PainSpot, score: number) => void;
  /** Whether each picked spot gets a 1–10 row; off for spots that don't hurt */
  scores?: boolean;
  /** The line shown before any spot is picked, in place of "Tap the muscles that hurt" */
  hint?: string;
}) => {
  const [mode, setMode] = useState<Mode>("muscles");
  const [width, setWidth] = useState(0);
  const figureWidth = (width - GAP) / 2;
  const height = Math.min(MAX_HEIGHT, (figureWidth * BODY_HEIGHT) / BODY_WIDTH);
  const pain = { spots, joints: mode === "joints", onPick };

  return (
    <View className="gap-3">
      <SlidingTabs
        options={[
          { value: "muscles", label: "Muscles" },
          { value: "joints", label: "Joints" },
        ]}
        value={mode}
        onChange={setMode}
        fontSize={13}
      />
      <View
        onLayout={e => setWidth(Math.round(e.nativeEvent.layout.width))}
        className="flex-row justify-center rounded-2xl bg-[#1b1b1a] pt-3 pb-2"
        style={{ gap: GAP, minHeight: 200 }}
      >
        {width > 0 &&
          ([FRONT, BACK] as const).map(view => (
            <View key={view === FRONT ? "front" : "back"} className="items-center gap-1">
              <Sides flipped={view === FRONT} />
              <Figure
                view={view}
                height={height}
                selected={NONE}
                secondary={NONE}
                stressed={NONE}
                withThighExtras={view === FRONT}
                rim="#6a6a69"
                pain={pain}
              />
              <Sides label={view === FRONT ? "Front" : "Back"} flipped={view === FRONT} />
            </View>
          ))}
      </View>
      {spots.length ? (
        <View className="gap-2">
          {spots.map(spot => {
            const name = painSpotLabel(spot);
            const label = name.charAt(0).toUpperCase() + name.slice(1);
            return (
              <View
                key={`${spot.kind}:${spot.part}:${spot.side}`}
                className="rounded-[12px] bg-[#2a2a29] p-2.5"
              >
                <View className="flex-row items-center justify-between">
                  <P className="text-[15px]" fontFamily="Rubik-SemiBold">
                    {label}
                  </P>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${label}`}
                    hitSlop={8}
                    onPress={() => onPick(spot)}
                  >
                    <Ionicons name="close" size={18} color="#8e8e93" />
                  </Pressable>
                </View>
                {scores && <ScoreRow value={spot.score} onChange={n => onScore(spot, n)} />}
              </View>
            );
          })}
          {scores && (
            <P className="text-[12px] text-[#8e8e93]">
              New spots start at 3 · tap a number to change it
            </P>
          )}
        </View>
      ) : (
        <P className="text-[13px] text-[#8e8e93]">
          {hint ?? (mode === "muscles" ? "Tap the muscles that hurt" : "Tap the joints that hurt")}
        </P>
      )}
    </View>
  );
};
