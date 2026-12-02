import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BandPicture } from "../src/components/equipment/BandPicture";
import { EquipmentForm } from "../src/components/equipment/EquipmentForm";
import { P } from "../src/components/P";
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
import { STRENGTH_LABEL } from "../src/workout/labels";

export default function EquipmentScreen() {
  const [items, setItems] = useState<SelectEquipment[]>([]);
  const [editing, setEditing] = useState<SelectEquipment | "new" | null>(null);
  // Hides the empty state until the first load, so it doesn't flash before the bands appear
  const [loaded, setLoaded] = useState(false);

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

  const remove = (item: SelectEquipment) =>
    Alert.alert(`Remove ${item.name}?`, "Logged sets keep showing it.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await removeEquipment(item.id);
          setEditing(null);
          reload();
        },
      },
    ]);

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
              <View key={item.id}>
                {i > 0 && <Divider />}
                <View className="flex-row items-center gap-3.5 px-4 min-h-[64px]">
                  <Pressable
                    onPress={() => setEditing(item)}
                    className="flex-row items-center flex-1 gap-3.5 py-3"
                  >
                    <BandPicture image={item.image} color={item.color} />
                    <View className="flex-1">
                      <P className="text-[17px]">{item.name}</P>
                      <P className="text-sm text-[#a1a1a6]">
                        {[
                          item.brand,
                          STRENGTH_LABEL[item.strength as keyof typeof STRENGTH_LABEL],
                          item.assistKg ? `~${item.assistKg} kg` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </P>
                    </View>
                  </Pressable>
                  <Pressable
                    accessibilityLabel="Move up"
                    disabled={i === 0}
                    onPress={() => move(i, -1)}
                    style={{ opacity: i === 0 ? 0.3 : 1 }}
                  >
                    <Ionicons name="chevron-up" size={20} color="#E5E5E7" />
                  </Pressable>
                  <Pressable
                    accessibilityLabel="Move down"
                    disabled={i === active.length - 1}
                    onPress={() => move(i, 1)}
                    style={{ opacity: i === active.length - 1 ? 0.3 : 1 }}
                  >
                    <Ionicons name="chevron-down" size={20} color="#E5E5E7" />
                  </Pressable>
                </View>
              </View>
            ))}
          </Section>
        </ScrollView>
      )}
      <Sheet visible={editing !== null} onClose={() => setEditing(null)} swipeToClose>
        {editing !== null && (
          <EquipmentForm
            initial={editing === "new" ? undefined : editing}
            onSave={save}
            onCancel={() => setEditing(null)}
            onRemove={editing === "new" ? undefined : () => remove(editing)}
          />
        )}
      </Sheet>
    </SafeAreaView>
  );
}
