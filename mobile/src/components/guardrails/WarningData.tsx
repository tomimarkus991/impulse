import { addWeeks, format, subDays } from "date-fns";
import React from "react";
import { View } from "react-native";
import type { ExerciseKind, Pattern } from "../../db/types";
import { formatSet, splitLeadingReps } from "../../workout/formatSet";
import { markedWeeks } from "../../workout/guardrails/deload";
import {
  fromYmd,
  illIn,
  monday,
  painSessions,
  trainingWorkouts,
  weekTotals,
  ymd,
} from "../../workout/guardrails/history";
import { illBreak } from "../../workout/guardrails/copy";
import type { Watched } from "../../workout/guardrails/index";
import { EASE_STEPS, type GuardrailInput } from "../../workout/guardrails/types";
import { PATTERN_LABEL } from "../../workout/labels";
import { outcomeIcon } from "../../workout/eventOutcome";
import { painInfo } from "../../workout/pain";
import { readinessLevel } from "../../workout/readiness";
import { rpeInfo } from "../../workout/rpe";
import { P } from "../P";
import { Icon, type IconName } from "../ui/Icon";
import { Label } from "../progress/parts";
import { Battery } from "../workout/Battery";
import { SEVERITY_COLOR } from "./colors";

const BAR_HEIGHT = 96;
const GREY = "#48484a";

/** A dashed horizontal line from short segments: RN's dashed border needs all four sides */
const DashedLine = ({ bottom }: { bottom: number }) => (
  <View
    pointerEvents="none"
    className="absolute left-0 right-0 flex-row overflow-hidden"
    style={{ bottom, height: 1, gap: 4 }}
  >
    {Array.from({ length: 60 }, (_, i) => (
      <View key={i} style={{ width: 5, height: 1, backgroundColor: "#ffffff" }} />
    ))}
  </View>
);

type Bar = { key: string; value: number; label: string; color: string; top?: string };

/** Plain-View bars with their value on top and a label under; `avg` draws the dashed line */
const Bars = ({ bars, max, avg }: { bars: Bar[]; max: number; avg?: number }) => {
  const scale = (v: number) => (max > 0 ? (v / max) * BAR_HEIGHT : 0);
  return (
    <View>
      <View className="flex-row items-end gap-2" style={{ height: BAR_HEIGHT + 20 }}>
        {bars.map(b => (
          <View key={b.key} className="flex-1 items-center justify-end">
            <P className="text-[12px] text-[#a1a1a6] mb-1">{b.top ?? b.value}</P>
            <View
              className="w-full rounded-md"
              style={{ height: Math.max(2, scale(b.value)), backgroundColor: b.color }}
            />
          </View>
        ))}
        {avg != null && avg > 0 && <DashedLine bottom={scale(avg)} />}
      </View>
      <View className="flex-row gap-2 mt-1.5">
        {bars.map(b => (
          <P
            key={b.key}
            className="flex-1 text-[11px] text-[#8e8e93] text-center"
            numberOfLines={1}
          >
            {b.label}
          </P>
        ))}
      </View>
    </View>
  );
};

const Card = ({ children }: { children: React.ReactNode }) => (
  <View className="rounded-[18px] bg-[#222221] p-3 gap-3">{children}</View>
);

/** "Name ……… 4 sets" rows */
type CountRow = { key: string; name: string; value: string; icon?: IconName | null };

const CountRows = ({ rows }: { rows: CountRow[] }) => (
  <View className="gap-2">
    {rows.map(r => (
      <View key={r.key} className="flex-row justify-between gap-3">
        <P className="text-[15px] flex-shrink" numberOfLines={1}>
          {r.name}
        </P>
        <View className="flex-row items-center gap-1.5">
          <P className="text-[15px] text-[#a1a1a6]">{r.value}</P>
          {r.icon && <Icon name={r.icon} size={16} />}
        </View>
      </View>
    ))}
  </View>
);

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

type Props = { warning: Watched; input: GuardrailInput; bandNames: Map<string, string> };

/** Volume jump: the pattern's sets for the last 5 weeks with the 4-week average, then this week's */
const VolumeData = ({ warning: w, input }: Props) => {
  const pattern = w.fix?.kind === "cap" ? w.fix.pattern : w.key.slice("volume:".length);
  const mine = input.sets.filter(s => input.exercises.get(s.exerciseId)?.pattern === pattern);
  const thisWeek = monday(input.now);
  const weeks = weekTotals(mine, addWeeks(thisWeek, -4), addWeeks(thisWeek, 1));
  const avg = weeks.slice(0, 4).reduce((n, x) => n + x.count, 0) / 4;
  const perExercise = new Map<string, number>();
  for (const s of mine)
    if (s.source !== "log" && Date.parse(s.startedAt) >= thisWeek.getTime())
      perExercise.set(s.exerciseId, (perExercise.get(s.exerciseId) ?? 0) + 1);
  const label = PATTERN_LABEL[pattern as Pattern] ?? pattern;
  return (
    <Card>
      <Label left={`${label} · sets per week`} right={`Average ${Math.round(avg)}`} />
      <Bars
        max={Math.max(avg, ...weeks.map(x => x.count))}
        avg={avg}
        bars={weeks.map((x, i) => ({
          key: x.weekStart.toISOString(),
          value: x.count,
          label: i === weeks.length - 1 ? "This week" : format(x.weekStart, "d MMM"),
          color: i === weeks.length - 1 ? SEVERITY_COLOR.amber : GREY,
        }))}
      />
      <Label left="This week" />
      <CountRows
        rows={[...perExercise]
          .sort(([, a], [, b]) => b - a)
          .map(([id, n]) => ({
            key: id,
            name: input.exercises.get(id)?.name ?? id,
            value: plural(n, "set", "sets"),
          }))}
      />
    </Card>
  );
};

/** Pain trend: the spot's last sessions as bars coloured by score, then what loads it */
const PainData = ({ warning: w, input }: Props) => {
  const spot = w.key.slice("pain:".length);
  const sessions = painSessions(input.pain).get(spot) ?? [];
  const shown = sessions.slice(-6);
  const since = ymd(subDays(input.now, 28));
  const loads = new Map<string, number>();
  for (const s of sessions.filter(x => x.date >= since))
    for (const id of s.exerciseIds) loads.set(id, (loads.get(id) ?? 0) + 1);
  return (
    <Card>
      <Label left="Pain per session" />
      <Bars
        max={10}
        bars={shown.map((s, i) => ({
          key: `${s.date}-${i}`,
          value: s.score,
          label: format(fromYmd(s.date), "d MMM"),
          color: painInfo(s.score).color,
        }))}
      />
      {loads.size > 0 && (
        <>
          <Label left="Loads this spot" right="Last 4 weeks" />
          <CountRows
            rows={[...loads]
              .sort(([, a], [, b]) => b - a)
              .map(([id, n]) => ({
                key: id,
                name: input.exercises.get(id)?.name ?? id,
                value: plural(n, "workout", "workouts"),
              }))}
          />
        </>
      )}
    </Card>
  );
};

/** Ramp-up: days off and why, and the planned 60 → 80 → 100% */
const RampUpData = ({ warning: w, input }: Props) => {
  let status: string | undefined = illBreak(w) ?? undefined;
  if (!status && w.state === "open") {
    const last = trainingWorkouts(input.sets)
      .filter(x => Date.parse(x.startedAt) <= input.now.getTime())
      .at(-1);
    if (last)
      status = illIn(input.outcomes, Date.parse(last.startedAt) + 1, input.now.getTime())?.status;
  }
  const whyOff = status === "sick" ? "Sick" : status === "injured" ? "Injured" : "No workouts";
  // The next step: 0 until the first eased workout, then the action's own step
  const next = w.state === "active" && w.action?.fix?.kind === "easeIn" ? w.action.fix.step : 0;
  const steps = [...EASE_STEPS.map(p => p * 100), 100];
  return (
    <Card>
      <Label left="Time off" />
      <CountRows
        rows={[
          { key: "days", name: "Days off", value: String(w.level) },
          { key: "why", name: "Why", value: whyOff, icon: outcomeIcon(status) },
        ]}
      />
      <Label left="Ease in over 3 workouts" />
      <View className="flex-row items-center gap-2">
        {steps.map((pct, i) => (
          <React.Fragment key={i}>
            {i > 0 && <P className="text-[15px] text-[#6b6b6e]">→</P>}
            <View
              className="flex-1 items-center rounded-xl py-2.5"
              style={{ backgroundColor: i === next ? "#0A84FF" : "#2c2c2b" }}
            >
              <P className="text-[17px]" fontFamily="Rubik-SemiBold">
                {pct}%
              </P>
              <P className="text-[11px] text-[#e5e5ea]">Workout {i + 1}</P>
            </View>
          </React.Fragment>
        ))}
      </View>
    </Card>
  );
};

/** A set's text with its unit: "6" → "6 reps", "8 · +14 kg" → "8 reps · +14 kg" */
const setText = (text: string, kind: ExerciseKind) => {
  const reps = kind === "reps" ? splitLeadingReps(text) : null;
  return reps ? `${reps.count} reps${reps.rest}` : text;
};

/** Dropped out: sessions per week over the last 12 weeks, then last time's sets */
const DroppedOutData = ({ warning: w, input, bandNames }: Props) => {
  const rest = w.key.slice("droppedOut:".length);
  const ids = rest.startsWith("pattern:")
    ? [...input.exercises.values()]
        .filter(e => e.pattern === rest.slice("pattern:".length))
        .map(e => e.id)
    : [rest.slice("ex:".length)];
  const mine = input.sets.filter(s => s.source !== "log" && ids.includes(s.exerciseId));
  const thisWeek = monday(input.now);
  const from = addWeeks(thisWeek, -11);
  const weeks = Array.from({ length: 12 }, (_, i) => ({
    start: addWeeks(from, i),
    sessions: new Set<string>(),
  }));
  for (const s of mine) {
    const i = Math.round(
      (monday(new Date(s.startedAt)).getTime() - from.getTime()) / (7 * 86_400_000)
    );
    if (i >= 0 && i < 12) weeks[i].sessions.add(s.workoutId);
  }
  const lastId = w.fix?.kind === "addBack" ? w.fix.exerciseId : null;
  const lastSet = [...mine].reverse().find(s => lastId == null || s.exerciseId === lastId);
  const lastSets = lastSet
    ? mine.filter(s => s.workoutId === lastSet.workoutId && s.exerciseId === lastSet.exerciseId)
    : [];
  const ex = lastSet ? input.exercises.get(lastSet.exerciseId) : undefined;
  return (
    <Card>
      <Label left="Sessions · last 12 weeks" />
      <View className="flex-row items-end gap-1.5" style={{ height: 52 }}>
        {weeks.map(x => (
          <View key={x.start.toISOString()} className="flex-1 items-center justify-end gap-1">
            {x.sessions.size === 0 ? (
              <View
                style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: "#3a3a39" }}
              />
            ) : (
              Array.from({ length: Math.min(4, x.sessions.size) }, (_, i) => (
                <View
                  key={i}
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 3.5,
                    backgroundColor: SEVERITY_COLOR.blue,
                  }}
                />
              ))
            )}
          </View>
        ))}
      </View>
      <View className="flex-row justify-between">
        <P className="text-[11px] text-[#8e8e93]">{format(from, "d MMM")}</P>
        <P className="text-[11px] text-[#8e8e93]">This week</P>
      </View>
      {lastSet && ex && (
        <>
          <Label
            left={`Last time · ${format(new Date(lastSet.startedAt), "d MMM")}`}
            right={ex.name}
          />
          <View className="gap-1.5">
            {lastSets.map((s, i) => (
              <View key={s.setId} className="flex-row gap-3">
                <P className="text-[15px] text-[#8e8e93] w-5">{i + 1}</P>
                <P className="text-[15px] flex-shrink">
                  {setText(formatSet(s.segments, ex.kind, ex.loadStyle, bandNames), ex.kind)}
                </P>
              </View>
            ))}
          </View>
        </>
      )}
    </Card>
  );
};

/** Deload: sets per week for the last 6 full weeks with the average line */
const DeloadData = ({ input }: Props) => {
  const weeks = markedWeeks(input).slice(-6);
  const avg = weeks.length ? weeks.reduce((n, x) => n + x.count, 0) / weeks.length : 0;
  return (
    <Card>
      <Label left="Sets per week" right={`Average ${Math.round(avg)}`} />
      <Bars
        max={Math.max(avg, ...weeks.map(x => x.count))}
        avg={avg}
        bars={weeks.map(x => ({
          key: x.weekStart.toISOString(),
          value: x.count,
          label: format(x.weekStart, "d MMM"),
          color: x.lighter ? SEVERITY_COLOR.blue : GREY,
        }))}
      />
    </Card>
  );
};

/** Running on empty: the last 5 workouts' readiness and effort (RPE, "9 Very hard") */
const EmptyData = ({ input }: Props) => {
  const last5 = trainingWorkouts(input.sets).slice(-5).reverse();
  return (
    <Card>
      <Label left="Last 5 workouts" right="Readiness · Effort" />
      <View className="gap-2.5">
        {last5.map(x => {
          const level = readinessLevel(x.readiness);
          return (
            <View key={x.id} className="flex-row items-center gap-3">
              <P className="flex-1 text-[15px]">{format(new Date(x.startedAt), "EEE d MMM")}</P>
              <View className="flex-row items-center gap-1.5 w-[92px]">
                {level ? (
                  <>
                    <Battery level={level} width={24} />
                    <P className="text-[13px]" style={{ color: level.color }}>
                      {level.label}
                    </P>
                  </>
                ) : (
                  <P className="text-[13px] text-[#6b6b6e]">—</P>
                )}
              </View>
              <P
                className="text-[14px] w-[96px] text-right"
                style={{ color: x.rpe != null ? rpeInfo(x.rpe).color : "#6b6b6e" }}
                fontFamily="Rubik-Medium"
              >
                {x.rpe != null ? `${x.rpe} ${rpeInfo(x.rpe).word}` : "—"}
              </P>
            </View>
          );
        })}
      </View>
    </Card>
  );
};

/** The data behind a warning, by rule (spec 1.2) */
export const WarningData = (props: Props) => {
  switch (props.warning.rule) {
    case "volume":
      return <VolumeData {...props} />;
    case "pain":
      return <PainData {...props} />;
    case "rampUp":
      return <RampUpData {...props} />;
    case "droppedOut":
      return <DroppedOutData {...props} />;
    case "deload":
      return <DeloadData {...props} />;
    case "empty":
      return <EmptyData {...props} />;
    case "massage":
      // A start card only: its title already says which areas and when
      return null;
    case "sideGap":
      // The title already holds the gap; the measurement history lives on its own screen
      return null;
  }
};
