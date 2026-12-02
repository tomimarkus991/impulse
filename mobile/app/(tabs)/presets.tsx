import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { NewPresetForm } from "../../src/components/calendar/addSheet/AllPresetsView";
import { P } from "../../src/components/P";
import { RealButton } from "../../src/components/ui/RealButton";
import { createPreset, loadPresets } from "../../src/db/presets";
import { loadTemplateCounts } from "../../src/db/templates";
import { SelectPreset } from "../../src/db/types";
import { useEvent } from "../../src/hooks/EventContext";
import {
  otherPresets,
  pinnedPresets,
  visiblePresets,
} from "../../src/utils/presets";

const exerciseCount = (total: number) =>
  total === 0
    ? "No exercises yet"
    : `${total} exercise${total === 1 ? "" : "s"}`;

const PresetRow = ({
  preset,
  total,
}: {
  preset: SelectPreset;
  total: number;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={`${preset.title}, ${exerciseCount(total)}`}
    onPress={() => router.push(`/presets/${preset.id}`)}
    className="flex-row items-center h-[60px] gap-3.5 border-b border-[#2f2f2e]"
  >
    <View
      className="rounded-full size-3.5"
      style={{ backgroundColor: preset.color }}
    />
    <P className="flex-1 text-[17px]" numberOfLines={1}>
      {preset.title}
    </P>
    <P className="text-[15px] text-[#a1a1a6]">{exerciseCount(total)}</P>
    <Ionicons name="chevron-forward" size={18} color="#8e8e93" />
  </Pressable>
);

export default function PresetsScreen() {
  // Shared with the add sheet, so a preset created here shows up there too
  const { presets, setPresets } = useEvent();
  const [counts, setCounts] = useState<Map<number, number>>(new Map());
  const [isCreating, setIsCreating] = useState(false);

  const reload = useCallback(async () => {
    const [nextPresets, nextCounts] = await Promise.all([
      loadPresets(),
      loadTemplateCounts(),
    ]);
    setPresets(nextPresets);
    setCounts(nextCounts);
  }, [setPresets]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const visible = visiblePresets(presets);
  const ordered = [...pinnedPresets(visible), ...otherPresets(visible)];

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <View className="flex-row items-center justify-between px-5 pt-4 pb-2">
        <P className="text-2xl" fontFamily="Rubik-SemiBold">
          Presets
        </P>
        {!isCreating && (
          <RealButton
            size="pill"
            icon="add"
            title="New"
            accessibilityLabel="New preset"
            onPress={() => setIsCreating(true)}
          />
        )}
      </View>

      <ScrollView className="flex-1 px-5" keyboardShouldPersistTaps="handled">
        {isCreating && (
          <View className="pt-2 pb-4">
            <NewPresetForm
              initialTitle=""
              onCancel={() => setIsCreating(false)}
              onCreate={async (title, color) => {
                // All presets, archived too, so the new id never reuses an archived one
                const preset = await createPreset(presets, { title, color });
                setIsCreating(false);
                await reload();
                router.push(`/presets/${preset.id}`);
              }}
            />
          </View>
        )}

        {ordered.map((preset) => (
          <PresetRow
            key={preset.id}
            preset={preset}
            total={counts.get(preset.id) ?? 0}
          />
        ))}

        {ordered.length === 0 && !isCreating && (
          <P className="pt-6 text-base text-center text-[#a1a1a6]">
            No presets yet. Tap New to make one.
          </P>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
