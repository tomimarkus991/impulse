import { differenceInCalendarDays, format } from "date-fns";
import React from "react";
import { Pressable, View } from "react-native";
import { fromYmd } from "../../workout/guardrails/history";
import type { Watched } from "../../workout/guardrails/index";
import { EASE_STEPS } from "../../workout/guardrails/types";
import { P } from "../P";
import { Icon } from "../ui/Icon";
import { RealButton } from "../ui/RealButton";

export type CardAction = {
  label: string;
  /** What the button does, under it */
  effect: string;
  onPress: () => void;
  /** The deep green button (the one that is good for you); the rest are grey */
  main?: boolean;
  /** Greyed out: nothing to do it to (every chip unticked) */
  disabled?: boolean;
};

/**
 * Every workout-start card's frame: a coloured edge, the title, one sentence, a strip of the
 * user's own numbers, the actions side by side with what each does under it, and a quiet keep link
 */
export const StartCardShell = ({
  color,
  title,
  text,
  children,
  actions,
  keep,
  onKeep,
}: {
  color: string;
  title: string;
  text: string;
  children?: React.ReactNode;
  actions: CardAction[];
  keep: string;
  onKeep: () => void;
}) => (
  <View
    className="rounded-[18px] bg-[#222221] p-3 gap-1.5"
    style={{ borderLeftWidth: 3, borderLeftColor: color }}
  >
    <P className="text-[16px]" fontFamily="Rubik-SemiBold">
      {title}
    </P>
    <P className="text-[14px] text-[#a1a1a6]">{text}</P>
    {children}
    {actions.length > 0 && (
      <View className="flex-row gap-2 mt-1">
        {actions.map(a => (
          <View key={a.label} className="flex-1">
            <RealButton
              size="pill"
              variant={a.main ? "success" : "neutral"}
              title={a.label}
              accessibilityLabel={`${a.label}: ${a.effect}`}
              disabled={a.disabled}
              onPress={a.onPress}
            />
            <P className="text-[12px] text-[#a1a1a6] text-center mt-1">{a.effect}</P>
          </View>
        ))}
      </View>
    )}
    <Pressable
      accessibilityRole="button"
      hitSlop={8}
      onPress={onKeep}
      className="self-center py-2 active:opacity-60"
    >
      <P className="text-[14px] text-[#a1a1a6]" fontFamily="Rubik-SemiBold">
        {keep}
      </P>
    </Pressable>
  </View>
);

/** A dark pill with coloured text, and an icon before it when given */
export const TagPill = ({
  text,
  color,
  icon,
}: {
  text: string;
  color: string;
  icon?: React.ReactNode;
}) => (
  <View className="flex-row items-center gap-1.5 rounded-lg bg-[#1a1a19] px-2 py-1">
    {icon}
    <P className="text-[12px]" fontFamily="Rubik-SemiBold" numberOfLines={1} style={{ color }}>
      {text}
    </P>
  </View>
);

/** One tile of a strip: a small caps line, a bold name and a pill */
export const Tile = ({
  top,
  name,
  pill,
  ring,
}: {
  top: string;
  name: string;
  pill?: React.ReactNode;
  /** Outlined in this colour: the tile that is today */
  ring?: string;
}) => (
  <View
    className="flex-1 items-center rounded-xl bg-[#2c2c2b] py-2 px-1"
    style={ring ? { borderWidth: 2, borderColor: ring } : undefined}
  >
    <P className="text-[11px] uppercase tracking-wider text-[#a1a1a6]">{top}</P>
    <P className="text-[14px] my-0.5" fontFamily="Rubik-SemiBold" numberOfLines={1}>
      {name}
    </P>
    {pill}
  </View>
);

export const Strip = ({ children }: { children: React.ReactNode }) => (
  <View className="flex-row gap-1.5 my-1.5">{children}</View>
);

const GREEN = "#30D158";
const MUTED = "#a1a1a6";

/** Coming back: today, next and then, with the load each gets */
export const EaseInStrip = ({ w, color }: { w: Watched; color: string }) => {
  const step = w.fix?.kind === "easeIn" ? w.fix.step : 0;
  const steps = [...EASE_STEPS.slice(step), 1];
  const words = ["Today", "Next", "Then"];
  return (
    <Strip>
      {steps.map((p, i) => (
        <Tile
          key={i}
          top={words[i] ?? "Then"}
          name={`${Math.round(p * 100)}%`}
          ring={i === 0 ? color : undefined}
          pill={
            <TagPill
              text={p === 1 ? "Full" : i === 0 ? "Easy" : "Steady"}
              color={p === 1 ? GREEN : i === 0 ? color : MUTED}
            />
          }
        />
      ))}
    </Strip>
  );
};

const WEEK_WORDS = ["4 wk ago", "3 wk", "2 wk", "Last wk", "This wk"];

/** Volume jump: the pattern's sets per week, this week in the card's colour */
export const VolumeBars = ({ w, color }: { w: Watched; color: string }) => {
  if (!w.weeks) return null;
  const all = [...w.weeks.before, w.weeks.thisWeek];
  const max = Math.max(...all, 1);
  return (
    <View className="my-1.5">
      <View className="flex-row items-end gap-1.5" style={{ height: 80 }}>
        {all.map((n, i) => {
          const now = i === all.length - 1;
          return (
            <View key={i} className="flex-1 items-center justify-end h-full">
              <P className="text-[11px] mb-0.5" style={{ color: now ? color : MUTED }}>
                {String(Math.round(n))}
              </P>
              <View
                className="w-full rounded-t-md rounded-b-sm"
                style={{
                  height: Math.max(4, (n / max) * 60),
                  backgroundColor: now ? color : "#48484a",
                }}
              />
            </View>
          );
        })}
      </View>
      <View className="flex-row gap-1.5 mt-1">
        {WEEK_WORDS.map((t, i) => (
          <P
            key={t}
            className="flex-1 text-center text-[10px] uppercase"
            style={{ color: i === WEEK_WORDS.length - 1 ? color : MUTED }}
          >
            {t}
          </P>
        ))}
      </View>
    </View>
  );
};

/** Deload: one box per hard week in a row, then a dashed box for this week */
export const WeekRun = ({ weeks, color }: { weeks: number; color: string }) => {
  // The last 8 at most, still numbered from the run's start
  const shown = Math.min(weeks, 8);
  return (
    <View className="flex-row gap-1 my-1.5">
      {Array.from({ length: shown }, (_, i) => (
        <View
          key={i}
          className="flex-1 h-[34px] items-center justify-center rounded-lg"
          style={{ backgroundColor: `${color}40` }}
        >
          <P className="text-[11px]" fontFamily="Rubik-SemiBold" style={{ color }}>
            {`W${weeks - shown + i + 1}`}
          </P>
        </View>
      ))}
      <View
        className="flex-1 h-[34px] items-center justify-center rounded-lg"
        style={{ borderWidth: 2, borderStyle: "dashed", borderColor: GREEN }}
      >
        <P className="text-[11px]" fontFamily="Rubik-SemiBold" style={{ color: GREEN }}>
          Now
        </P>
      </View>
    </View>
  );
};

/** A pain score's colour: mild yellow, moderate orange, high red */
export const painScoreColor = (score: number) =>
  score <= 4 ? "#FFD60A" : score <= 6 ? "#FF9F0A" : "#FF453A";

/** "Today", "Yesterday", "Mon" within the week, else "2 Dec" */
export const painDay = (date: string, now: Date) => {
  const d = fromYmd(date);
  const days = differenceInCalendarDays(now, d);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return days < 7 ? format(d, "EEE") : format(d, "d MMM");
};

/** Pain: the last days the spot hurt, with what it hurt on and the score */
export const PainStrip = ({
  w,
  names,
  now,
}: {
  w: Watched;
  names: Map<string, string>;
  now: Date;
}) => {
  if (!w.history?.length) return null;
  return (
    <Strip>
      {w.history.map(h => (
        <Tile
          key={h.date}
          top={painDay(h.date, now)}
          name={(h.exerciseId && names.get(h.exerciseId)) || "Logged"}
          pill={
            <TagPill
              text={`${h.score}/10`}
              color={painScoreColor(h.score)}
              icon={<Icon name="pain" size={14} accessibilityLabel="Pain" />}
            />
          }
        />
      ))}
    </Strip>
  );
};

/** Massage: its type and how hard, and the areas */
export const MassageStrip = ({ w, color, count }: { w: Watched; color: string; count: number }) => {
  const m = w.massage;
  if (!m) return null;
  return (
    <Strip>
      <Tile
        top="Type"
        name={w.reason.split(" · ")[0]}
        pill={m.intensity != null ? <TagPill text={`${m.intensity}/5`} color={color} /> : null}
      />
      <Tile
        top="Areas"
        name={m.areas[0].toUpperCase() + m.areas.slice(1)}
        pill={
          count > 0 ? (
            <TagPill text={`${count} ${count === 1 ? "exercise" : "exercises"}`} color={MUTED} />
          ) : null
        }
      />
    </Strip>
  );
};
