import React from "react";
import { View } from "react-native";
import {
  leftOutTitle,
  rowLine,
  workoutSubtitle,
  workoutTitle,
  type Generated,
} from "../../../workout/generate";
import { P } from "../../P";
import { ExerciseThumb } from "../../progress/ExerciseThumb";
import { RealButton } from "../../ui/RealButton";
import { MakerHeader } from "./MakeWorkoutView";

/**
 * "Make a workout", second view: the made workout with ↻ on each exercise, what the injury rule
 * left out with "Add anyway", then Save as preset and Start.
 */
export const MadeWorkoutView = ({
  made,
  saved,
  onBack,
  onSwap,
  onAddBack,
  onSave,
  onStart,
}: {
  made: Generated;
  /** Saved as a preset already: the button says so */
  saved: boolean;
  onBack: () => void;
  onSwap: (index: number) => void;
  onAddBack: (id: string) => void;
  onSave: () => void;
  onStart: () => void;
}) => (
  <View className="gap-5">
    <MakerHeader
      title={workoutTitle(made.groups, made.minutes)}
      subtitle={workoutSubtitle(made)}
      onBack={onBack}
    />

    {made.rows.length ? (
      <View className="rounded-[14px] bg-[#2c2c2b] px-3.5">
        {made.rows.map((r, i) => (
          <View
            key={r.id}
            className="flex-row items-center gap-3 py-3"
            style={i ? { borderTopWidth: 1, borderTopColor: "#3a3a39" } : undefined}
          >
            <ExerciseThumb exercise={{ ...r, image: r.image ?? null }} size={44} />
            <View className="flex-1">
              <P className="text-[16px]" fontFamily="Rubik-Medium" numberOfLines={2}>
                {r.name}
              </P>
              <P className="text-[14px] text-[#a1a1a6]">{rowLine(r)}</P>
            </View>
            <RealButton
              variant="neutral"
              size="pillSm"
              icon="refresh"
              accessibilityLabel={`Swap ${r.name}`}
              onPress={() => onSwap(i)}
            />
          </View>
        ))}
      </View>
    ) : (
      <P className="text-[15px] text-[#a1a1a6]">
        Nothing fits these picks. Go back and pick more to train.
      </P>
    )}

    {made.leftOut.length > 0 && (
      <View className="gap-2 rounded-[14px] bg-[#2c2c2b] p-3.5">
        <P className="text-[15px] text-[#a1a1a6]" fontFamily="Rubik-Medium">
          {leftOutTitle(made)}
        </P>
        {made.leftOut.map(l => (
          <View key={l.row.id} className="flex-row items-center gap-3">
            <P className="flex-1 text-[15px]" numberOfLines={1}>
              {l.row.name}
            </P>
            <RealButton
              variant="neutral"
              size="pillSm"
              title="Add anyway"
              accessibilityLabel={`Add ${l.row.name} anyway`}
              onPress={() => onAddBack(l.row.id)}
            />
          </View>
        ))}
      </View>
    )}

    <View className="flex-row gap-2">
      <RealButton
        className="flex-1"
        variant="neutral"
        title={saved ? "Saved" : "Save as preset"}
        icon={saved ? "check" : "save"}
        disabled={saved || !made.rows.length}
        onPress={onSave}
      />
      <RealButton
        className="flex-1"
        title="Start"
        icon="play"
        disabled={!made.rows.length}
        onPress={onStart}
      />
    </View>
  </View>
);
