import React, { useState } from "react";
import { Icon } from "../ui/Icon";
import { Pressable, View } from "react-native";
import { painInfo, type PainEntry } from "../../workout/pain";
import {
  digitsOf,
  painSpotLabel,
  type PainPick,
  type PainSide,
  type PainSpot,
} from "../../workout/setTags";
import { BODY_HEIGHT, BODY_WIDTH, BACK, FRONT } from "../exercises/bodyPaths";
import { Figure } from "../exercises/BodyMap";
import { P } from "../P";
import { SlidingTabs } from "../ui/SlidingTabs";
import { FingerSheet } from "./FingerSheet";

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

/**
 * 1–10 in a row tinted yellow to red, the picked one filled and ringed (as in RpePicker), with a
 * card under it saying what the picked score means
 */
const ScoreRow = ({ value, onChange }: { value: number; onChange: (n: number) => void }) => {
  const picked = value >= 1 && value <= 10 ? painInfo(value) : null;
  return (
    <View className="gap-2 mt-2">
      <View className="flex-row gap-1">
        {Array.from({ length: 10 }, (_, i) => i + 1).map(n => {
          const info = painInfo(n);
          const selected = n === value;
          return (
            <Pressable
              key={n}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`Pain ${n} of 10, ${info.word}`}
              onPress={() => onChange(n)}
              className="flex-1 h-8 items-center justify-center rounded-[7px]"
              style={{
                backgroundColor: info.color + (selected ? "" : "33"),
                ...(selected ? { borderWidth: 2, borderColor: "#fff" } : null),
              }}
            >
              <P
                className="text-[13px]"
                fontFamily="Rubik-SemiBold"
                style={{ color: selected ? "#111" : "#c7c7cc" }}
              >
                {n}
              </P>
            </Pressable>
          );
        })}
      </View>
      <View className="flex-row justify-between">
        <P className="text-[12px] text-[#8e8e93]">Barely there</P>
        <P className="text-[12px] text-[#8e8e93]">Severe</P>
      </View>
      {picked && (
        <View
          className="flex-row items-center gap-3 rounded-[12px] px-3 py-2"
          style={{
            backgroundColor: picked.color + "22",
            borderWidth: 1,
            borderColor: picked.color + "66",
          }}
        >
          <P
            className="text-[32px] leading-[36px]"
            fontFamily="Rubik-ExtraBold"
            style={{ color: picked.color }}
          >
            {value}
          </P>
          <View className="flex-1">
            <P className="text-[16px] text-white" fontFamily="Rubik-Bold">
              {picked.word}
            </P>
            <P className="text-[13px] text-[#c7c7cc]">{picked.sentence}</P>
          </View>
        </View>
      )}
    </View>
  );
};

/**
 * Where it hurt, picked on the body: front and back side by side, muscles or joints. Each side of
 * a muscle or joint is its own spot; the picked spots show under the body and tap off there too.
 * Without scores it picks spots that don't hurt (protecting one, one that feels off). A hand's
 * Fingers dot asks which fingers (FingerSheet) instead of marking all five.
 */
export const PainPicker = ({
  spots,
  onPick,
  onScore,
  scores = true,
  hint,
  noScoreLabel,
  list = true,
}: {
  spots: PainEntry[];
  onPick: (pick: PainPick) => void;
  onScore: (spot: PainSpot, score: number) => void;
  /** Whether each picked spot gets a 1–10 row; off for spots that don't hurt */
  scores?: boolean;
  /** The line shown before any spot is picked, in place of "Tap the muscles that hurt" */
  hint?: string;
  /** Shown beside each picked spot's name when `scores` is off, e.g. "no score" */
  noScoreLabel?: string;
  /** Whether the picked spots are listed under the body; off, the body alone shows them */
  list?: boolean;
}) => {
  const [mode, setMode] = useState<Mode>("muscles");
  const [width, setWidth] = useState(0);
  const figureWidth = (width - GAP) / 2;
  const height = Math.min(MAX_HEIGHT, (figureWidth * BODY_HEIGHT) / BODY_WIDTH);
  // The hand whose Fingers dot was tapped, while the finger sheet is open
  const [fingersOf, setFingersOf] = useState<PainSide | null>(null);
  const pick = (spot: PainSpot) =>
    spot.kind === "joint" && spot.part === "fingers" && spot.side
      ? setFingersOf(spot.side)
      : onPick(spot);
  const pain = { spots, joints: mode === "joints", onPick: pick };
  const fingersPicked = (side: PainSide) => {
    const hand = spots.find(
      s => s.kind === "joint" && s.part === "fingers" && (s.side === side || s.side === null)
    );
    return hand ? digitsOf(hand) : [];
  };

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
      {list && spots.length ? (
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
                    {!scores && noScoreLabel != null && (
                      <P className="text-[13px] text-[#8e8e93]"> · {noScoreLabel}</P>
                    )}
                  </P>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${label}`}
                    hitSlop={8}
                    onPress={() => onPick(spot)}
                  >
                    <Icon name="close" size={18} color="#8e8e93" />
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
      {fingersOf && (
        <FingerSheet
          side={fingersOf}
          initial={{ left: fingersPicked("left"), right: fingersPicked("right") }}
          onDone={picks => {
            if (picks.length) onPick(picks);
            setFingersOf(null);
          }}
          onClose={() => setFingersOf(null)}
        />
      )}
    </View>
  );
};
