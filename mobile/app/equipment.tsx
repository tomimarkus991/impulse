import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  useReducedMotion,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { BandPicture } from "../src/components/equipment/BandPicture";
import { BrandBadge } from "../src/components/equipment/brands";
import { EquipmentForm } from "../src/components/equipment/EquipmentForm";
import { P } from "../src/components/P";
import { AskSheet } from "../src/components/ui/AskSheet";
import { RealButton } from "../src/components/ui/RealButton";
import { ScreenHeader } from "../src/components/ui/ScreenHeader";
import { Sheet } from "../src/components/ui/Sheet";
import { Divider, Section } from "../src/settings/SettingsRows";
import {
  createEquipment,
  EquipmentInput,
  loadEquipment,
  removeEquipment,
  updateEquipment,
} from "../src/db/equipment";
import type { SelectEquipment } from "../src/db/types";
import { formatAssist } from "../src/workout/formatAssist";
import { STRENGTH_LABEL } from "../src/workout/labels";

// Same look as the reorder arrows on the preset page's exercise cards
const MoveArrows = ({
  canMoveUp,
  canMoveDown,
  onMove,
}: {
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (direction: -1 | 1) => void;
}) => (
  <>
    <View className="w-px h-8 bg-[#3a3a39]" />
    <View className="items-center rounded-[10px] bg-[#222221] py-0.5">
      <Pressable
        accessibilityLabel="Move up"
        disabled={!canMoveUp}
        onPress={() => onMove(-1)}
        hitSlop={{ left: 6, right: 6 }}
        className="px-1.5"
        style={{ opacity: canMoveUp ? 1 : 0.25 }}
      >
        <Ionicons name="arrow-up" size={16} color="#a1a1a6" />
      </Pressable>
      <Pressable
        accessibilityLabel="Move down"
        disabled={!canMoveDown}
        onPress={() => onMove(1)}
        hitSlop={{ left: 6, right: 6 }}
        className="px-1.5"
        style={{ opacity: canMoveDown ? 1 : 0.25 }}
      >
        <Ionicons name="arrow-down" size={16} color="#a1a1a6" />
      </Pressable>
    </View>
  </>
);

export default function EquipmentScreen() {
  const [items, setItems] = useState<SelectEquipment[]>([]);
  const [editing, setEditing] = useState<SelectEquipment | "new" | null>(null);
  // Hides the empty state until the first load, so it doesn't flash before the bands appear
  const [loaded, setLoaded] = useState(false);
  const reduceMotion = useReducedMotion();
  // Rows glide to their new slot on move and fade on add/remove; reduced motion snaps instead
  const motion = reduceMotion
    ? {}
    : {
        layout: LinearTransition.duration(220).easing(Easing.out(Easing.cubic)),
        entering: FadeIn.duration(200),
        exiting: FadeOut.duration(150),
      };

  const reload = useCallback(async () => {
    setItems(await loadEquipment());
    setLoaded(true);
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);

  const active = items.filter(e => !e.archived);

  const save = async (input: EquipmentInput) => {
    // max+1, not a count: deletes and archived bands leave gaps, and equal positions break the arrows
    if (editing === "new")
      await createEquipment(input, Math.max(-1, ...items.map(e => e.position)) + 1);
    else if (editing) await updateEquipment(editing.id, input);
    setEditing(null);
    reload();
  };

  const move = async (index: number, direction: -1 | 1) => {
    const a = active[index];
    const b = active[index + direction];
    if (!a || !b) return;
    await updateEquipment(a.id, { position: b.position });
    await updateEquipment(b.id, { position: a.position });
    reload();
  };

  const [askRemove, setAskRemove] = useState<SelectEquipment | null>(null);
  const remove = async (item: SelectEquipment) => {
    setAskRemove(null);
    await removeEquipment(item.id);
    setEditing(null);
    reload();
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader
        title="Equipment"
        right={
          active.length > 0 && (
            <Pressable
              accessibilityLabel="Add band"
              onPress={() => setEditing("new")}
              className="items-center justify-center rounded-full size-11 bg-primary"
            >
              <Ionicons name="add" size={22} color="#fff" />
            </Pressable>
          )
        }
      />
      {!loaded ? null : active.length === 0 ? (
        <View className="items-center justify-center flex-1 gap-4 px-5">
          <Pressable
            accessibilityLabel="Add band"
            onPress={() => setEditing("new")}
            className="items-center justify-center rounded-full size-16 bg-primary"
          >
            <Ionicons name="add" size={32} color="#fff" />
          </Pressable>
          <P className="text-center text-[#a1a1a6]">Add your first band</P>
        </View>
      ) : (
        <ScrollView contentContainerClassName="gap-7 px-5 pt-4 pb-10">
          <Section title="Bands">
            {active.map((item, i) => (
              <Animated.View key={item.id} {...motion}>
                {i > 0 && <Divider />}
                <View className="flex-row items-center gap-3.5 px-4 min-h-[64px]">
                  <Pressable
                    onPress={() => setEditing(item)}
                    className="flex-row items-center flex-1 gap-3.5 py-3"
                  >
                    <BandPicture image={item.image} color={item.color} />
                    <View className="flex-1 gap-1">
                      <P className="text-[17px]">{item.name}</P>
                      <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
                        {item.brand && <BrandBadge name={item.brand} />}
                        <P className="text-sm text-[#a1a1a6]">
                          {[
                            STRENGTH_LABEL[item.strength as keyof typeof STRENGTH_LABEL],
                            formatAssist(item.assistKg, item.assistKgMax),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </P>
                      </View>
                    </View>
                  </Pressable>
                  <MoveArrows
                    canMoveUp={i > 0}
                    canMoveDown={i < active.length - 1}
                    onMove={d => move(i, d)}
                  />
                </View>
              </Animated.View>
            ))}
          </Section>
        </ScrollView>
      )}
      <Sheet visible={editing !== null} onClose={() => setEditing(null)}>
        {editing !== null && (
          <EquipmentForm
            initial={editing === "new" ? undefined : editing}
            onSave={save}
            onCancel={() => setEditing(null)}
            onRemove={editing === "new" ? undefined : () => setAskRemove(editing)}
          />
        )}
      </Sheet>
      {askRemove && (
        <AskSheet
          title={`Remove ${askRemove.name}?`}
          body="Logged sets keep showing it."
          onCancel={() => setAskRemove(null)}
        >
          <RealButton
            variant="danger"
            icon="trash-outline"
            title="Remove"
            onPress={() => remove(askRemove)}
          />
        </AskSheet>
      )}
    </SafeAreaView>
  );
}
