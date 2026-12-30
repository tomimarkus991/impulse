import React from "react";
import { Pressable, View } from "react-native";
import type { ExerciseKind } from "../../db/types";
import {
  RESERVE_COLORS,
  RESERVE_VALUES,
  reserveChip,
  reserveQuestion,
} from "../../workout/reserve";
import { P } from "../P";
import { Lip } from "../ui/Lip";
import { tint } from "../ui/tint";

/**
 * "How many more could you have done?" with 0 / 1 / 2 / 3+ (a hold's in seconds). Under the set
 * just ticked, and in the long-press sheet. Tapping the picked chip keeps it (under the set it
 * closes the chips, as any pick does); only with `clearable` (the sheet) it clears the answer.
 */
export const ReserveChips = ({
  kind,
  held,
  value,
  onPick,
  question,
  clearable = false,
}: {
  kind: ExerciseKind;
  /** The set's time held, for a hold's chips; ignored for reps */
  held: number;
  value: number | null;
  onPick: (value: number | null) => void;
  /** Draws the question, so the long-press sheet can match its own headings */
  question?: (text: string) => React.ReactNode;
  /** Tapping the picked chip clears the answer: only where the chips stay on screen after */
  clearable?: boolean;
}) => (
  <View className="gap-1.5">
    {question ? (
      question(reserveQuestion(kind))
    ) : (
      <P className="text-[14px] text-[#d1d1d6]">{reserveQuestion(kind)}</P>
    )}
    <View className="flex-row gap-1.5">
      {RESERVE_VALUES.map(v => {
        const color = RESERVE_COLORS[v];
        const picked = value === v;
        const text = reserveChip(kind, held, v);
        return (
          <Pressable
            key={v}
            className="flex-1"
            accessibilityRole="button"
            accessibilityState={{ selected: picked }}
            accessibilityLabel={`${text} left`}
            onPress={() => onPick(picked && clearable ? null : v)}
          >
            {({ pressed }) => (
              <Lip
                pressed={pressed}
                lip={3}
                sink={2}
                color={picked ? color : tint(color)}
                lipColor={picked ? `${color}99` : "#1f1f1e"}
                radius={9}
                height={38}
                faceClassName="items-center justify-center"
              >
                <P
                  className="text-[16px]"
                  fontFamily="Rubik-SemiBold"
                  style={{ color: picked ? "#000" : color }}
                >
                  {text}
                </P>
              </Lip>
            )}
          </Pressable>
        );
      })}
    </View>
  </View>
);
