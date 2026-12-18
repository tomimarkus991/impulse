import { useLocalSearchParams } from "expo-router";
import React from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { loadGroup } from "../../src/db/exerciseGroups";

/** A group's page: for now only its name, so the library's cards have somewhere to go */
export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const detail = loadGroup(id);
  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title={detail?.group.name ?? "Group"} />
    </SafeAreaView>
  );
}
