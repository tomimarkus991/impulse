import { router, useFocusEffect, type Href } from "expo-router";
import React, { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, Polyline } from "react-native-svg";
import {
  loadSessions,
  loadSiteEntries,
  loadWeighIns,
  onMeasureChange,
} from "../../db/measurements";
import type { SelectMeasurementSession, SelectWeighIn } from "../../db/types";
import {
  cardRows,
  changeColor,
  dayAndTime,
  dueLabel,
  lastMeasured,
  signed,
  sparkPoints,
  trendSummary,
} from "../../measure/display";
import {
  isAfternoon,
  measureDue,
  trendLine,
  weightTrend,
  type SiteEntry,
} from "../../measure/rules";
import { WeighInSheet } from "../measure/WeighInSheet";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Chevron, Label } from "./parts";

const BLUE = "#0A84FF";
const SPARK_W = 96;
const SPARK_H = 34;
const SPARK_PAD = 3;

// The measurement routes come with the measurement flow; drop the casts once app/measure.tsx and
// app/measurements.tsx exist
const MEASURE = "/measure" as Href;
const history = (site?: string) => (site ? `/measurements?site=${site}` : "/measurements") as Href;

type Data = {
  weighIns: SelectWeighIn[];
  sessions: SelectMeasurementSession[];
  entries: SiteEntry[];
  now: Date;
};

/** Weigh-ins, sessions and readings, reloaded on focus and whenever one is saved or deleted */
const useMeasureData = () => {
  const [data, setData] = useState<Data | null>(null);
  useFocusEffect(
    useCallback(() => {
      const load = () =>
        setData({
          weighIns: loadWeighIns(),
          sessions: loadSessions(),
          entries: loadSiteEntries(),
          now: new Date(),
        });
      load();
      const off = onMeasureChange(load);
      return () => {
        off();
      };
    }, [])
  );
  return data;
};

/** The 7-day average over the last 30 days, with a dot on today's end */
const Spark = ({ weighIns, now }: { weighIns: SelectWeighIn[]; now: Date }) => {
  const pts = sparkPoints(trendLine(weighIns, now), SPARK_W, SPARK_H, SPARK_PAD);
  if (pts.length < 2) return null;
  const end = pts[pts.length - 1];
  return (
    <Svg width={SPARK_W} height={SPARK_H}>
      <Polyline
        points={pts.map(p => `${p.x},${p.y}`).join(" ")}
        fill="none"
        stroke={BLUE}
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <Circle cx={end.x} cy={end.y} r={3} fill={BLUE} />
    </Svg>
  );
};

const WeightBlock = ({ weighIns, now }: { weighIns: SelectWeighIn[]; now: Date }) => {
  const [latest, prev] = weighIns;
  if (!latest) return <P className="text-[15px] text-[#a1a1a6]">No weigh-ins yet</P>;
  const trend = trendSummary(weightTrend(weighIns, now));
  const change = prev ? latest.kg - prev.kg : null;
  return (
    <View className="flex-row items-center gap-3">
      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <P className="text-[12.5px] text-[#a1a1a6]">{`Weight · ${dayAndTime(latest.at, now)}`}</P>
          {isAfternoon(latest.at) && (
            <View className="rounded-full px-2 py-0.5 bg-[#2c2c2b]">
              <P className="text-[11px] text-[#a1a1a6]" fontFamily="Rubik-Medium">
                afternoon
              </P>
            </View>
          )}
        </View>
        <View className="flex-row items-baseline gap-1.5">
          <P className="text-[30px]" fontFamily="Rubik-SemiBold">
            {latest.kg.toFixed(1)}
          </P>
          <P className="text-[15px] text-[#a1a1a6]">kg</P>
          {change != null && (
            <P
              className="text-[13px] ml-1"
              fontFamily="Rubik-Medium"
              style={{ color: changeColor(change) }}
            >
              {signed(change)}
            </P>
          )}
        </View>
        {trend && <P className="text-[12.5px] text-[#a1a1a6]">{trend}</P>}
      </View>
      <Spark weighIns={weighIns} now={now} />
    </View>
  );
};

/** The Progress tab's "Bodyweight & measurements" (spec 8 §3.1): weight, buttons, sites, last measured */
export const MeasureCard = () => {
  const data = useMeasureData();
  const [weighing, setWeighing] = useState(false);
  if (!data) return null;
  const { weighIns, sessions, entries, now } = data;
  const rows = cardRows(entries);
  const lastSession = sessions[0];
  const lastCalm = sessions.find(s => !s.pumped);
  const due = lastCalm && measureDue(sessions, now);

  return (
    <View>
      <Label
        left="Bodyweight & measurements"
        right={
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push(history())}
            hitSlop={8}
            className="active:opacity-60"
          >
            <P className="text-[13px]" style={{ color: BLUE }} fontFamily="Rubik-Medium">
              History
            </P>
          </Pressable>
        }
      />
      <View className="rounded-[18px] bg-[#222221] p-3">
        <WeightBlock weighIns={weighIns} now={now} />
        <View className="flex-row gap-2 mt-3">
          <RealButton
            className="flex-1"
            size="pill"
            title="Log weight"
            onPress={() => setWeighing(true)}
          />
          <RealButton
            className="flex-1"
            size="pill"
            variant="neutral"
            title="Measure"
            onPress={() => router.push(MEASURE)}
          />
        </View>
        {rows.length === 0 ? (
          <P className="mt-3 pt-3 border-t border-[#2c2c2b] text-[14px] text-[#a1a1a6]">
            Measure every few weeks to see change
          </P>
        ) : (
          rows.map(r => (
            <Pressable
              key={r.key}
              accessibilityRole="button"
              accessibilityLabel={`${r.label} ${r.value} cm, history`}
              onPress={() => router.push(history(r.key))}
              className="flex-row items-center gap-2.5 mt-3 pt-3 border-t border-[#2c2c2b] active:opacity-60"
            >
              <P className="flex-1 text-[15px]" numberOfLines={1}>
                {r.label}
              </P>
              <P className="text-[15px]" fontFamily="Rubik-SemiBold">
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
          ))
        )}
        {due && lastCalm ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(MEASURE)}
            className="mt-3 active:opacity-60"
          >
            <P className="text-[13px]" style={{ color: BLUE }} fontFamily="Rubik-Medium">
              {dueLabel(lastCalm.at, now)}
            </P>
          </Pressable>
        ) : (
          lastSession && (
            <P className="mt-3 text-[13px] text-[#8e8e93]">{lastMeasured(lastSession.at)}</P>
          )
        )}
      </View>
      {weighing && <WeighInSheet onClose={() => setWeighing(false)} />}
    </View>
  );
};
