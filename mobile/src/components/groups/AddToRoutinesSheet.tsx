import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { addGroupToRoutines } from "../../db/exerciseGroups";
import { useGroupOverlapAsk } from "./useGroupOverlapAsk";
import type { Section } from "../../db/types";
import { SECTION_LABEL } from "../../workout/labels";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";

const PURPLE = "#BF5AF2";

const routinesText = (n: number) => `${n} ${n === 1 ? "routine" : "routines"}`;

/**
 * Ticks the routines a group goes into, in one go (spec 20). Routines that already have it are
 * ticked and locked. The content of a Sheet, which the caller owns.
 */
export const AddToRoutinesSheet = ({
  group,
  routines,
  has,
  onDone,
}: {
  group: { id: string; name: string; section: string };
  /** Unarchived routines in the routine list's order */
  routines: { id: number; title: string; color: string }[];
  /** Routines that already have the group */
  has: Set<number>;
  onDone: (added: number[]) => void;
}) => {
  const [chosen, setChosen] = useState<number[]>([]);
  const overlapAsk = useGroupOverlapAsk();
  const toggle = (id: number) =>
    setChosen(c => (c.includes(id) ? c.filter(x => x !== id) : [...c, id]));

  return (
    <View className="gap-4">
      <View className="gap-1">
        <P className="text-[22px]" fontFamily="Rubik-SemiBold">
          Add {group.name} to routines
        </P>
        <P className="text-[15px] text-[#a1a1a6]">
          It goes at the end of each routine&apos;s{" "}
          {SECTION_LABEL[group.section as Section] ?? group.section} section.
        </P>
      </View>
      {routines.length === 0 && (
        <P className="text-[15px] text-[#a1a1a6]">No routines yet. Make one on the Presets tab.</P>
      )}
      {routines.length > 0 && (
        <View className="rounded-[18px] bg-[#2c2c2b] overflow-hidden">
          {routines.map((r, i) => {
            const locked = has.has(r.id);
            const ticked = locked || chosen.includes(r.id);
            return (
              <Pressable
                key={r.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: ticked, disabled: locked }}
                accessibilityLabel={locked ? `${r.title}, has it` : r.title}
                disabled={locked}
                onPress={() => toggle(r.id)}
                className="flex-row items-center gap-3 px-4 min-h-[52px] active:opacity-70"
                style={i > 0 ? { borderTopWidth: 1, borderTopColor: "#3a3a39" } : undefined}
              >
                <View
                  className="flex-row items-center flex-1 gap-3"
                  style={{ opacity: locked ? 0.45 : 1 }}
                >
                  <View
                    className="items-center justify-center rounded-[7px] size-[22px]"
                    style={
                      ticked
                        ? { backgroundColor: PURPLE }
                        : { borderWidth: 2, borderColor: "#6b6b70" }
                    }
                  >
                    {ticked && <Icon name="check" size={16} color="#fff" />}
                  </View>
                  <View className="rounded-full size-3" style={{ backgroundColor: r.color }} />
                  <P className="flex-1 text-[16px]" numberOfLines={1}>
                    {r.title}
                  </P>
                </View>
                {locked && <P className="text-[14px] text-[#a1a1a6]">Has it</P>}
              </Pressable>
            );
          })}
        </View>
      )}
      <RealButton
        color={PURPLE}
        disabled={!chosen.length}
        title={chosen.length ? `Add to ${routinesText(chosen.length)}` : "Add to routines"}
        onPress={async () => {
          // Some routines already have its exercises: join the group, or keep both
          const choice = await overlapAsk.ask(group.id, chosen);
          if (choice) onDone(addGroupToRoutines(group.id, chosen, choice));
        }}
      />
      {overlapAsk.sheet}
    </View>
  );
};
