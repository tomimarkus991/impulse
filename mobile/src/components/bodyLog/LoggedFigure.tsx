import React, { useState } from "react";
import { View } from "react-native";
import type { PainSpot } from "../../workout/setTags";
import { BACK, BODY_HEIGHT, BODY_WIDTH, FRONT } from "../exercises/bodyPaths";
import { Figure } from "../exercises/BodyMap";

const GAP = 16;
/** A bit under the picker's 300, so a list row stays a row */
const MAX_HEIGHT = 220;
const NONE: never[] = [];
const noop = () => {};

/**
 * The front and back figures with the logged spots lit, as the picker drew them, only to look at:
 * taps go through to the row it sits in.
 */
export const LoggedFigure = ({ spots }: { spots: PainSpot[] }) => {
  const [width, setWidth] = useState(0);
  const height = Math.min(MAX_HEIGHT, (((width - GAP) / 2) * BODY_HEIGHT) / BODY_WIDTH);
  const pain = { spots, joints: false, onPick: noop };
  return (
    <View
      pointerEvents="none"
      onLayout={e => setWidth(Math.round(e.nativeEvent.layout.width))}
      className="flex-row justify-center rounded-2xl bg-[#1b1b1a] py-2"
      style={{ gap: GAP }}
    >
      {width > 0 &&
        ([FRONT, BACK] as const).map(view => (
          <Figure
            key={view === FRONT ? "front" : "back"}
            view={view}
            height={height}
            selected={NONE}
            secondary={NONE}
            stressed={NONE}
            withThighExtras={view === FRONT}
            rim="#6a6a69"
            pain={pain}
          />
        ))}
    </View>
  );
};
