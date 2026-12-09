import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef } from "react";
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
  // One tap per button: a second tap before the reload would queue, undo or leave twice
  const busy = useRef(false);
  // Fresh data after a reload: the buttons it shows can be tapped again
  useEffect(() => {
    busy.current = false;
  }, [data]);
  const once = (run: () => void) => () => {
    if (busy.current) return;
    busy.current = true;
    try {
      run();
    } catch (e) {
      // A failed write brings no reload, so the buttons must not stay blocked
      busy.current = false;
      throw e;
    }
  };
  const reloadAfter = (run: () => void) =>
    once(() => {
      run();
      reload();
    });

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
            onFix={reloadAfter(() => queueFix(warning))}
            onDismiss={once(() => {
              dismissWarning(warning.key, warning.level);
              router.back();
            })}
            onUndo={reloadAfter(() => {
              if (warning.action) undoAction(warning.action.id);
            })}
          />
          <WarningData warning={warning} input={data.input} bandNames={data.bandNames} />
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}
