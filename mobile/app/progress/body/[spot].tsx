import { format } from "date-fns";
import { useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BodyLogSheet } from "../../../src/components/bodyLog/BodyLogSheet";
import { P } from "../../../src/components/P";
import { Chevron, Label } from "../../../src/components/progress/parts";
import { SpotChart } from "../../../src/components/progress/SpotChart";
import { ScreenHeader } from "../../../src/components/ui/ScreenHeader";
import { loadBodyLog, type LoggedBody } from "../../../src/db/bodyLog";
import { useBodyRows } from "../../../src/hooks/useBodyRows";
import { bodySpots, causeCounts, spotLogs, spotPoints } from "../../../src/workout/bodySpots";
import { fromYmd } from "../../../src/workout/guardrails/history";

/** One body spot (spec 1.7): its last 8 weeks, every log of it and what caused them */
export default function SpotScreen() {
  const { spot: key } = useLocalSearchParams<{ spot: string }>();
  const data = useBodyRows();
  const [editing, setEditing] = useState<LoggedBody | null>(null);
  const spot = data ? bodySpots(data.rows, data.now).find(s => s.key === key) : undefined;
  const logs = data ? spotLogs(data.rows, key) : [];
  const causes = data ? causeCounts(data.rows, key) : null;
  const open = (logId: string) =>
    loadBodyLog(logId).then(found => {
      if (found) setEditing(found);
    });

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title="" backLabel="Progress" />
      {data && !spot ? (
        <P className="px-4 pt-2 text-[15px] text-[#a1a1a6]">
          Nothing logged here in the last 8 weeks
        </P>
      ) : data && spot ? (
        <ScrollView contentContainerClassName="px-4 pb-10 gap-3">
          <P className="text-[28px]" fontFamily="Rubik-SemiBold">
            {spot.label}
          </P>
          <View>
            <Label left="Last 8 weeks" />
            <View className="rounded-[18px] bg-[#222221] p-3">
              <SpotChart points={spotPoints(data.rows, key, data.now)} logs={logs} now={data.now} />
            </View>
          </View>
          <View>
            <Label left="Logs" />
            <View className="rounded-[18px] bg-[#222221] p-3">
              {logs.map((l, i) => {
                const head = `${format(fromYmd(l.date), "d MMM")}${l.score ? ` · ${l.score}` : ""}`;
                const { logId } = l;
                return (
                  <Pressable
                    key={`${l.date}:${l.logId ?? l.line}:${i}`}
                    accessibilityRole={logId ? "button" : undefined}
                    disabled={!logId}
                    onPress={() => logId && open(logId)}
                    className={`flex-row items-center gap-2.5 active:opacity-60 ${i > 0 ? "mt-3 pt-3 border-t border-[#2c2c2b]" : ""}`}
                  >
                    <View className="flex-1">
                      <P className="text-[15px]" numberOfLines={1}>
                        <P className="text-[15px]" fontFamily="Rubik-SemiBold">
                          {head}
                        </P>
                        {` · ${l.line}`}
                      </P>
                      {l.sub && <P className="text-[13px] text-[#a1a1a6]">{l.sub}</P>}
                    </View>
                    {logId && <Chevron />}
                  </Pressable>
                );
              })}
            </View>
          </View>
          {causes && (
            <View>
              <Label left="Causes" />
              <View className="rounded-[18px] bg-[#222221] p-3">
                <P className="text-[15px]">{causes}</P>
              </View>
            </View>
          )}
        </ScrollView>
      ) : null}
      {editing && (
        <BodyLogSheet date={editing.log.date} editing={editing} onClose={() => setEditing(null)} />
      )}
    </SafeAreaView>
  );
}
