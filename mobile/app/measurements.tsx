import { format } from "date-fns";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WeightChart } from "../src/components/measure/WeightChart";
import { PasteWeighInsSheet } from "../src/components/measure/PasteWeighInsSheet";
import { WeighInSheet } from "../src/components/measure/WeighInSheet";
import { P } from "../src/components/P";
import { Chevron, Label } from "../src/components/progress/parts";
import { AskSheet } from "../src/components/ui/AskSheet";
import { Icon } from "../src/components/ui/Icon";
import { RealButton } from "../src/components/ui/RealButton";
import { ScreenHeader } from "../src/components/ui/ScreenHeader";
import { deleteSession } from "../src/db/measurements";
import type { SelectWeighIn } from "../src/db/types";
import { useMeasureData, type MeasureData } from "../src/hooks/useMeasureData";
import {
  cardRows,
  changeColor,
  dueLabel,
  lastMeasured,
  signed,
  siteHistory,
} from "../src/measure/display";
import { isAfternoon, measureDue } from "../src/measure/rules";
import { SITE_KEYS, siteOf, type SiteKey } from "../src/measure/sites";

const AMBER = "#FF9F0A";
const GREY = "#8e8e93";

const rowBorder = (i: number) => (i > 0 ? "mt-3 pt-3 border-t border-[#2c2c2b]" : "");

const Tag = ({
  label,
  color = "#a1a1a6",
  bg = "#2c2c2b",
}: {
  label: string;
  color?: string;
  bg?: string;
}) => (
  <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: bg }}>
    <P className="text-[11px]" style={{ color }} fontFamily="Rubik-Medium">
      {label}
    </P>
  </View>
);

const PumpedTag = () => <Tag label="pumped" color={AMBER} bg="#FF9F0A26" />;

const Footnote = ({ text }: { text: string }) => (
  <P className="px-1 text-[13px]" style={{ color: GREY }}>
    {text}
  </P>
);

/** Deleting a session keeps its weigh-in, because it is still a real bodyweight (spec 8 §1) */
const DeleteSessionAsk = ({ id, onDone }: { id: string; onDone: () => void }) => (
  <AskSheet title="Delete this measurement?" body="Its weigh-in stays." onCancel={onDone}>
    <RealButton
      variant="danger"
      icon="trash"
      title="Delete"
      onPress={() => {
        deleteSession(id);
        onDone();
      }}
    />
    <RealButton variant="neutral" title="Keep it" onPress={onDone} />
  </AskSheet>
);

/** The overview: the weight chart, one row per spot, the sessions and the latest weigh-ins */
const Overview = ({ data }: { data: MeasureData }) => {
  const { weighIns, sessions, entries, now } = data;
  const [width, setWidth] = useState(0);
  const [editing, setEditing] = useState<SelectWeighIn | null>(null);
  const [askDelete, setAskDelete] = useState<string | null>(null);
  const rows = cardRows(entries);
  const lastCalm = sessions.find(s => !s.pumped);
  const due = !!lastCalm && measureDue(sessions, now);
  const spotCount = (sessionId: string) =>
    new Set(entries.filter(e => e.sessionId === sessionId).map(e => e.site)).size;

  return (
    <>
      <ScrollView contentContainerClassName="px-4 pt-2 pb-10 gap-5">
        <View onLayout={e => setWidth(e.nativeEvent.layout.width)}>
          <WeightChart weighIns={weighIns} now={now} width={width} />
        </View>

        {(rows.length > 0 || sessions.length > 0) && (
          <View>
            <Label
              left="Measurements"
              right={
                <Pressable
                  accessibilityRole="link"
                  hitSlop={8}
                  onPress={() => router.push("/measure")}
                  className="active:opacity-60"
                >
                  <P className="text-[13px]" style={{ color: "#0A84FF" }} fontFamily="Rubik-Medium">
                    Measure
                  </P>
                </Pressable>
              }
            />
            <View className="rounded-[18px] bg-[#222221] p-3">
              {rows.length === 0 && (
                <P className="text-[14px] text-[#a1a1a6]">Measure every few weeks to see change</P>
              )}
              {rows.map((r, i) => (
                <Pressable
                  key={r.key}
                  accessibilityRole="button"
                  accessibilityLabel={`${r.label} ${r.value} cm, every entry`}
                  onPress={() =>
                    router.push({ pathname: "/measurements", params: { site: r.key } })
                  }
                  className={`flex-row items-center gap-2.5 active:opacity-60 ${rowBorder(i)}`}
                >
                  <P className="flex-1 text-[15px]" numberOfLines={1}>
                    {r.label}
                  </P>
                  <P
                    className="text-[15px]"
                    fontFamily="Rubik-SemiBold"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {r.value}
                  </P>
                  {r.change != null && (
                    <P
                      className="text-[13px] min-w-[36px] text-right"
                      fontFamily="Rubik-Medium"
                      style={{ color: changeColor(r.change) }}
                    >
                      {signed(r.change)}
                    </P>
                  )}
                  <Chevron />
                </Pressable>
              ))}
              {due && lastCalm ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push("/measure")}
                  className="mt-3 active:opacity-60"
                >
                  <P className="text-[13px]" style={{ color: "#0A84FF" }} fontFamily="Rubik-Medium">
                    {dueLabel(lastCalm.at, now)}
                  </P>
                </Pressable>
              ) : (
                sessions[0] && (
                  <P className="mt-3 text-[13px]" style={{ color: GREY }}>
                    {lastMeasured(sessions[0].at)}
                  </P>
                )
              )}
            </View>
          </View>
        )}

        {sessions.length > 0 && (
          <View>
            <Label left="Sessions" />
            <View className="rounded-[18px] bg-[#222221] p-3">
              {sessions.map((s, i) => {
                const n = spotCount(s.id);
                return (
                  <Pressable
                    key={s.id}
                    onLongPress={() => setAskDelete(s.id)}
                    className={`flex-row items-center gap-2.5 ${rowBorder(i)}`}
                  >
                    <P className="text-[15px]">{format(new Date(s.at), "EEE d MMM yyyy")}</P>
                    {s.pumped && <PumpedTag />}
                    <P className="flex-1 text-right text-[13px] text-[#a1a1a6]">
                      {`${n} ${n === 1 ? "spot" : "spots"}`}
                    </P>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Delete this measurement"
                      hitSlop={8}
                      onPress={() => setAskDelete(s.id)}
                      className="active:opacity-60"
                    >
                      <Icon name="more" size={20} color={GREY} />
                    </Pressable>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {weighIns.length > 0 && (
          <View>
            <Label left="Weigh-ins" />
            <View className="rounded-[18px] bg-[#222221] p-3">
              {weighIns.slice(0, 5).map((w, i) => (
                <Pressable
                  key={w.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${w.kg.toFixed(1)} kg, edit`}
                  onPress={() => setEditing(w)}
                  className={`flex-row items-center gap-2 active:opacity-60 ${rowBorder(i)}`}
                >
                  <View className="flex-1 flex-row flex-wrap items-center gap-2">
                    <P className="text-[15px]">
                      {format(new Date(w.at), "EEE d MMM yyyy · HH:mm")}
                    </P>
                    {isAfternoon(w.at) && <Tag label="afternoon" />}
                  </View>
                  <P
                    className="text-[15px]"
                    fontFamily="Rubik-SemiBold"
                    style={{ fontVariant: ["tabular-nums"] }}
                  >
                    {`${w.kg.toFixed(1)} kg`}
                  </P>
                </Pressable>
              ))}
              <Pressable
                accessibilityRole="link"
                onPress={() =>
                  router.push({ pathname: "/measurements", params: { view: "weight" } })
                }
                className="flex-row items-center mt-3 pt-3 border-t border-[#2c2c2b] active:opacity-60"
              >
                <P className="flex-1 text-[15px]" style={{ color: "#0A84FF" }}>
                  {`All ${weighIns.length} weigh-ins`}
                </P>
                <Chevron />
              </Pressable>
            </View>
          </View>
        )}

        {rows.some(r => siteOf(r.key).sided) && <Footnote text="L / R in cm" />}
      </ScrollView>
      {editing && (
        <WeighInSheet
          id={editing.id}
          initialKg={editing.kg}
          at={editing.at}
          onClose={() => setEditing(null)}
        />
      )}
      {askDelete && <DeleteSessionAsk id={askDelete} onDone={() => setAskDelete(null)} />}
    </>
  );
};

/** Every weigh-in, newest first; a tap edits or deletes it */
const WeighIns = ({ weighIns }: { weighIns: SelectWeighIn[] }) => {
  const [editing, setEditing] = useState<SelectWeighIn | null>(null);
  const [pasting, setPasting] = useState(false);
  return (
    <>
      <ScrollView contentContainerClassName="px-4 pt-2 pb-10 gap-3">
        <Pressable
          accessibilityRole="button"
          onPress={() => setPasting(true)}
          className="self-end active:opacity-60"
          hitSlop={8}
        >
          <P className="text-[14px]" style={{ color: "#0A84FF" }} fontFamily="Rubik-Medium">
            Paste a list
          </P>
        </Pressable>
        <View className="rounded-[18px] bg-[#222221] p-3">
          {weighIns.length === 0 && <P className="text-[15px] text-[#a1a1a6]">No weigh-ins yet</P>}
          {weighIns.map((w, i) => (
            <Pressable
              key={w.id}
              accessibilityRole="button"
              accessibilityLabel={`${w.kg.toFixed(1)} kg, edit`}
              onPress={() => setEditing(w)}
              className={`flex-row items-center gap-2 active:opacity-60 ${rowBorder(i)}`}
            >
              <View className="flex-1 flex-row flex-wrap items-center gap-2">
                <P className="text-[15px]">{format(new Date(w.at), "EEE d MMM yyyy · HH:mm")}</P>
                {isAfternoon(w.at) && <Tag label="afternoon" />}
                {w.source === "session" && <Tag label="from a measurement" />}
              </View>
              <P
                className="text-[15px]"
                fontFamily="Rubik-SemiBold"
                style={{ fontVariant: ["tabular-nums"] }}
              >
                {`${w.kg.toFixed(1)} kg`}
              </P>
              <Chevron />
            </Pressable>
          ))}
        </View>
      </ScrollView>
      {editing && (
        <WeighInSheet
          id={editing.id}
          initialKg={editing.kg}
          at={editing.at}
          onClose={() => setEditing(null)}
        />
      )}
      {pasting && <PasteWeighInsSheet onClose={() => setPasting(false)} />}
    </>
  );
};

/** Every entry for one site, newest first; pumped ones tagged and greyed */
const SiteEntries = ({ data, site }: { data: MeasureData; site: SiteKey }) => {
  const rows = siteHistory(data.entries, site);
  const [askDelete, setAskDelete] = useState<string | null>(null);
  return (
    <>
      <ScrollView contentContainerClassName="px-4 pt-2 pb-10 gap-3">
        <View className="rounded-[18px] bg-[#222221] p-3">
          {rows.length === 0 && <P className="text-[15px] text-[#a1a1a6]">Not measured yet</P>}
          {rows.map((r, i) => (
            <Pressable
              key={r.sessionId}
              accessibilityHint="Long press to delete this measurement"
              onLongPress={() => setAskDelete(r.sessionId)}
              className={`flex-row items-center gap-2.5 ${rowBorder(i)}`}
            >
              <P className="text-[15px]" style={r.pumped ? { color: GREY } : undefined}>
                {format(new Date(r.at), "EEE d MMM yyyy")}
              </P>
              {r.pumped && <PumpedTag />}
              <P
                className="flex-1 text-right text-[15px]"
                fontFamily="Rubik-SemiBold"
                style={{ fontVariant: ["tabular-nums"], ...(r.pumped && { color: GREY }) }}
              >
                {r.value}
              </P>
            </Pressable>
          ))}
        </View>
        <Footnote text={siteOf(site).sided ? "L / R in cm" : "in cm"} />
      </ScrollView>
      {askDelete && <DeleteSessionAsk id={askDelete} onDone={() => setAskDelete(null)} />}
    </>
  );
};

const isSiteKey = (s: string | undefined): s is SiteKey =>
  s != null && (SITE_KEYS as readonly string[]).includes(s);

/**
 * Measurement history (spec 8 §3.8). Plain, it is the overview; `?view=weight` lists every
 * weigh-in and `?site=<key>` every entry for one site.
 */
export default function MeasurementsScreen() {
  const { site, view } = useLocalSearchParams<{ site?: string; view?: string }>();
  const data = useMeasureData();
  const siteKey = isSiteKey(site) ? site : null;
  const title = siteKey ? siteOf(siteKey).label : "Bodyweight";

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title={title} />
      {data &&
        (siteKey ? (
          <SiteEntries data={data} site={siteKey} />
        ) : view === "weight" ? (
          <WeighIns weighIns={data.weighIns} />
        ) : (
          <Overview data={data} />
        ))}
    </SafeAreaView>
  );
}
