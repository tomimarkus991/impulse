import { router, useLocalSearchParams } from "expo-router";
import React from "react";
import { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WarningData } from "../../../src/components/guardrails/WarningData";
import { WarningTopCard } from "../../../src/components/guardrails/WarningTopCard";
import { P } from "../../../src/components/P";
import { ScreenHeader } from "../../../src/components/ui/ScreenHeader";
import { dismissWarning, queueFix, undoAction } from "../../../src/db/guardrails";
import { useGuardrails } from "../../../src/hooks/useGuardrails";

/** One warning (spec 1.2): what it is and the fix on top, the data behind it below */
export default function WarningScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const { data, reload } = useGuardrails();
  const warning = data?.watched.find(w => w.key === key);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title="" backLabel="Progress" />
      {data && !warning ? (
        <P className="px-4 pt-2 text-[15px] text-[#a1a1a6]">This warning has cleared</P>
      ) : data && warning ? (
        <ScrollView contentContainerClassName="px-4 pb-10 gap-3">
          <P className="text-[28px]" fontFamily="Rubik-SemiBold">
            {warning.subject}
          </P>
          <WarningTopCard
            warning={warning}
            names={data.names}
            onFix={() => {
              queueFix(warning);
              reload();
            }}
            onDismiss={() => {
              dismissWarning(warning.key, warning.level);
              router.back();
            }}
            onUndo={() => {
              if (warning.action) undoAction(warning.action.id);
              reload();
            }}
          />
          <WarningData warning={warning} input={data.input} bandNames={data.bandNames} />
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}
