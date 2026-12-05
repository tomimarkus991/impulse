import React, { useState } from "react";
import { View } from "react-native";
import { painSpotLabel, TAG_COLOR, type PainSpot } from "../../workout/setTags";
import { BODY_HEIGHT, BODY_WIDTH, BACK, FRONT } from "../exercises/bodyPaths";
import { Figure } from "../exercises/BodyMap";
import { P } from "../P";
import { SlidingTabs } from "../ui/SlidingTabs";
import { TagChip } from "./SetNoteSheet";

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
 * Where it hurt, picked on the body: front and back side by side, muscles or joints. Each side of
 * a muscle or joint is its own spot; the picked spots show under the body and tap off there too.
 */
export const PainPicker = ({
  spots,
  onPick,
}: {
  spots: PainSpot[];
  onPick: (spot: PainSpot) => void;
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
        <View className="flex-row flex-wrap gap-2">
          {spots.map(spot => (
            <TagChip
              key={`${spot.kind}:${spot.part}:${spot.side}`}
              label={`${painSpotLabel(spot)}  ✕`}
              color={TAG_COLOR.pain}
              selected
              small
              onPress={() => onPick(spot)}
            />
          ))}
        </View>
      ) : (
        <P className="text-[13px] text-[#8e8e93]">
          {mode === "muscles" ? "Tap the muscles that hurt" : "Tap the joints that hurt"}
        </P>
      )}
    </View>
  );
};
