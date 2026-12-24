import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ApiError, apiFetch } from "../../src/api/client";
import { P } from "../../src/components/P";
import { cardSummary } from "../../src/components/templates/TemplateItemCard";
import { Icon } from "../../src/components/ui/Icon";
import { RealButton } from "../../src/components/ui/RealButton";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { loadEquipment } from "../../src/db/equipment";
import { loadExercises } from "../../src/db/exercises";
import { newId } from "../../src/db/ids";
import { loadPresets } from "../../src/db/presets";
import { saveShareImport } from "../../src/db/shares";
import type { SelectEquipment, SelectExercise } from "../../src/db/types";
import { useEvent } from "../../src/hooks/EventContext";
import {
  codeFromInput,
  previewSections,
  type ReceiveFailure,
  receiveFailure,
  unmatchedNote,
} from "../../src/share/receive";
import {
  parseSharePackage,
  planShareImport,
  type ShareImportPlan,
  type SharePackage,
} from "../../src/share/share";
import { textColorOn } from "../../src/utils/presets";

type Loaded = { pkg: SharePackage; exercises: SelectExercise[]; equipment: SelectEquipment[] };

/** Plans against the phone as it is now, so the preview shows exactly what Add writes. */
const plan = async ({ pkg, exercises, equipment }: Loaded) =>
  planShareImport(
    pkg,
    { exercises, equipment, presetIds: (await loadPresets()).map(p => p.id) },
    newId
  );

/** Back, or to the Presets tab when the link opened the app straight onto this screen. */
const leave = () => {
  if (router.canGoBack()) router.back();
  else router.replace("/(tabs)/presets");
  return true;
};

const exerciseCount = (n: number) => `${n} ${n === 1 ? "exercise" : "exercises"}`;

/**
 * Add shared workout (spec 2026-12-05): opened by a share link (scheme://share/<code>) or by
 * Add from code. Shows what the sender planned, mapped onto this phone's exercises and bands.
 */
export default function AddSharedWorkoutScreen() {
  const params = useLocalSearchParams<{ code: string }>();
  const code = codeFromInput(params.code ?? "");
  const { setPresets } = useEvent();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [preview, setPreview] = useState<ShareImportPlan | null>(null);
  const [failure, setFailure] = useState<ReceiveFailure | null>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    try {
      // A link with a broken code reads like one for a workout that's gone
      if (!code) throw new ApiError(404, "Shared workout not found");
      const [data, exercises, equipment] = await Promise.all([
        apiFetch(`/shares/${code}`),
        loadExercises(),
        loadEquipment(),
      ]);
      const next = { pkg: parseSharePackage(JSON.stringify(data)), exercises, equipment };
      setLoaded(next);
      setPreview(await plan(next));
    } catch (error) {
      setFailure(receiveFailure(error));
    }
  }, [code]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const exercises = useMemo(
    () =>
      new Map([...(loaded?.exercises ?? []), ...(preview?.newExercises ?? [])].map(e => [e.id, e])),
    [loaded, preview]
  );
  const bandNames = useMemo(
    () => new Map((loaded?.equipment ?? []).map(b => [b.id, b.name])),
    [loaded]
  );

  const add = async () => {
    if (!loaded || adding) return;
    setAdding(true);
    try {
      // Planned again: a preset made since the preview would otherwise take the same id
      const preset = saveShareImport(await plan(loaded));
      setPresets(await loadPresets());
      router.replace(`/presets/${preset.id}`);
    } catch {
      setAdding(false);
      setFailure({
        icon: "warning",
        title: "Couldn't add the workout",
        body: "Nothing was changed on your phone. Try again.",
        retry: true,
      });
    }
  };

  const pkg = loaded?.pkg;
  const note = preview && unmatchedNote(preview.unmatchedBands);
  const onColor = pkg ? textColorOn(pkg.preset.color) : undefined;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title="Shared workout" onBack={leave} />

      {failure ? (
        <View className="flex-1 px-5">
          <View className="items-center gap-2 pt-16">
            <Icon name={failure.icon} size={44} />
            <P className="mt-2 text-xl text-center" fontFamily="Rubik-SemiBold">
              {failure.title}
            </P>
            <P className="text-[15px] text-center text-[#a1a1a6]">{failure.body}</P>
          </View>
          <View className="gap-3 pb-4 mt-auto">
            {failure.retry && (
              <RealButton
                title="Retry"
                onPress={() => {
                  setFailure(null);
                  load();
                }}
              />
            )}
            <RealButton variant="neutral" title="Back" onPress={leave} />
          </View>
        </View>
      ) : !pkg || !preview ? (
        <View className="items-center flex-1 pt-24">
          <ActivityIndicator />
        </View>
      ) : (
        <>
          <ScrollView contentContainerClassName="px-5 pt-2 pb-6">
            <View className="p-4 rounded-2xl" style={{ backgroundColor: pkg.preset.color }}>
              <P className="text-2xl" fontFamily="Rubik-SemiBold" style={{ color: onColor }}>
                {pkg.preset.title}
              </P>
              <P className="text-sm opacity-80" style={{ color: onColor }}>
                {[pkg.sender && `From ${pkg.sender}`, exerciseCount(preview.templateItems.length)]
                  .filter(Boolean)
                  .join(" · ")}
              </P>
            </View>

            {previewSections(preview.templateItems).map(section => (
              <View key={section.section} className="gap-2 mt-5">
                <P
                  className="text-xs tracking-wider uppercase text-[#8e8e93]"
                  fontFamily="Rubik-SemiBold"
                >
                  {section.label}
                </P>
                {section.items.map(item => {
                  const exercise = exercises.get(item.exerciseId);
                  return (
                    <View
                      key={item.id}
                      className="flex-row items-center gap-3 px-4 py-3 rounded-2xl bg-[#1c1c1b]"
                    >
                      {item.supersetGroup && (
                        <View className="items-center justify-center rounded-md size-6 bg-[#3a3a39]">
                          <P className="text-[13px]" fontFamily="Rubik-SemiBold">
                            {item.supersetGroup}
                          </P>
                        </View>
                      )}
                      <View className="flex-1">
                        <P className="text-[17px]">{exercise?.name ?? "Exercise"}</P>
                        <P className="text-sm text-[#a1a1a6]">
                          {cardSummary(item, exercise, bandNames)}
                        </P>
                      </View>
                    </View>
                  );
                })}
              </View>
            ))}

            {note && (
              <View className="px-4 py-3 mt-5 rounded-2xl bg-[#3a2f12]">
                <P className="text-sm text-[#ffd479]">{note}</P>
              </View>
            )}
          </ScrollView>
          <View className="px-5 pt-2 pb-4">
            <RealButton title="Add to my presets" icon="add" onPress={add} disabled={adding} />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}
