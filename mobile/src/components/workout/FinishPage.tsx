import { ReportRoot } from "../../devReport/ReportOverlay";
import Ionicons from "@expo/vector-icons/Ionicons";
import { format } from "date-fns";
import React, { useEffect, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ExerciseKind, LoadStyle } from "../../db/types";
import {
  countPastAdds,
  finalCounts,
  applyTemplateChanges,
  loadTemplateRefs,
  SessionDetail,
  toDraft,
  updateWorkout,
} from "../../db/workoutSession";
import {
  formatVolume,
  setsLine,
  VsLast,
  vsLastTime,
  workoutVolumeKg,
} from "../../workout/finishSummary";
import { routineOrder, routineSupersets } from "../../workout/routineOrder";
import {
  DiffLine,
  diffLineText,
  orderLineText,
  supersetLineText,
  removeReason,
  templateDiff,
} from "../../workout/templateDiff";
import { sortLayout } from "../../workout/templateLayout";
import type { SetDraft } from "../../workout/types";
import { P } from "../P";
import { HeroBackdrop, HeroIconButton } from "../presets/PresetHero";
import { RealButton } from "../ui/RealButton";
import { ReadinessBadge } from "./Battery";
import { Confetti } from "./Confetti";
import { RpePicker } from "./RpePicker";
import { useWorkoutClock } from "./WorkoutHero";

const GREEN = "#30D158";
const RED = "#FF6961";
const MUTED = "#8e8e93";
const CARD = "#2c2c2b";

/** One block of the page. A section with no body is left out, title and all. */
type Section = { key: string; title?: string; body: React.ReactNode | null };

const SectionView = ({ title, children }: { title?: string; children: React.ReactNode }) => (
  <View className="gap-2">
    {title ? (
      <P className="text-[13px] uppercase tracking-wider text-[#8e8e93]" fontFamily="Rubik-Bold">
        {title}
      </P>
    ) : null}
    {children}
  </View>
);

const Tile = ({ value, label }: { value: string; label: string }) => (
  <View className="flex-1 gap-0.5 p-3 rounded-[16px]" style={{ backgroundColor: CARD }}>
    <P
      className="text-[22px] leading-[28px] text-white"
      fontFamily="Rubik-ExtraBold"
      style={{ fontVariant: ["tabular-nums"] }}
      numberOfLines={1}
      adjustsFontSizeToFit
    >
      {value}
    </P>
    <P className="text-[13px] text-[#8e8e93]">{label}</P>
  </View>
);

const VsBadge = ({ vs }: { vs: VsLast }) => {
  const [text, color] =
    vs.type === "up"
      ? [`▲ ${vs.label}`, GREEN]
      : vs.type === "down"
        ? [`▼ ${vs.label}`, RED]
        : vs.type === "same"
          ? ["= same", MUTED]
          : ["first time", MUTED];
  return (
    <P className="text-[14px]" fontFamily="Rubik-SemiBold" style={{ color }}>
      {text}
    </P>
  );
};

/**
 * How the workout went, as one full page, shown once it has ended: a preset-coloured header with
 * confetti, time / sets / volume, each exercise against last time on the workout's timeline, then
 * the template changes. Head back (or ⌄, or the back button) applies the ticked template changes
 * and returns to the finished workout; nothing asks again, the workout already ended.
 */
export const FinishPage = ({
  detail,
  title,
  color,
  lastByWe,
  bandNames,
  onDone,
}: {
  detail: SessionDetail;
  title: string;
  color: string;
  /** Last time's work sets per workout exercise (the same ones the ghosts use) */
  lastByWe: Map<string, SetDraft[]>;
  bandNames: Map<string, string>;
  onDone: () => void;
}) => {
  const insets = useSafeAreaInsets();
  const { workout } = detail;
  const clock = useWorkoutClock(workout);
  const [lines, setLines] = useState<DiffLine[]>([]);
  const [templateNames, setTemplateNames] = useState<Map<string, string>>(new Map());
  const [pastAdds, setPastAdds] = useState<Map<string, number>>(new Map());
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [celebrate, setCelebrate] = useState(true);
  const [rpe, setRpe] = useState(workout.rpe);

  // Final statuses (already written when the workout ended)
  const counts = finalCounts(detail);
  const countById = new Map(counts.map(c => [c.id, c]));

  useEffect(() => {
    let live = true;
    (async () => {
      // No preset means no template to update (applyTemplateChanges would ignore the lines)
      // A failed checklist must never trap the page: Head back then applies no template changes
      if (workout.presetId != null) {
        try {
          const template = await loadTemplateRefs(workout.presetId);
          // Moved during the workout: offer to keep the order, unticked like the other suggestions
          const order = routineOrder(template, detail.exercises);
          const supersets = routineSupersets(template, detail.exercises);
          const diff: DiffLine[] = [
            ...templateDiff(template, counts),
            ...(order.moves.length ? [{ type: "order" as const, ...order, checked: false }] : []),
            // Regrouped during the workout: offer to keep the supersets, unticked too
            ...(supersets ? [{ type: "supersets" as const, ...supersets, checked: false }] : []),
          ];
          const addedIds = diff.flatMap(l => (l.type === "add" ? [l.exerciseId] : []));
          const adds = addedIds.length
            ? await countPastAdds(workout.presetId, addedIds, workout.id)
            : new Map<string, number>();
          if (!live) return;
          setPastAdds(adds);
          setTemplateNames(
            new Map(template.flatMap(t => (t.name ? [[t.exerciseId, t.name]] : [])))
          );
          setLines(diff);
        } catch (e) {
          console.warn("Finish page: template checklist failed to load", e);
        }
      }
      if (live) setReady(true);
    })();
    return () => {
      live = false;
    };
    // Loaded once per opening; the workout can't change behind this page
  }, []);

  const name = (exerciseId: string) =>
    detail.exercises.find(e => e.exerciseId === exerciseId)?.exercise.name ??
    templateNames.get(exerciseId) ??
    "Exercise";

  let done = 0;
  let planned = 0;
  for (const we of detail.exercises) {
    const c = countById.get(we.id);
    if (!c || c.status === "skipped") continue;
    const work = c.workSets - c.skippedSets;
    done += work;
    planned += Math.max(we.plannedSets - c.skippedSets, work);
  }
  const volume = workoutVolumeKg(
    detail.exercises.map(we => ({
      kind: we.exercise.kind as ExerciseKind,
      sets: we.sets.filter(s => !s.skipped),
    }))
  );

  const headBack = () => {
    if (busy) return; // a double tap would add template items twice
    setBusy(true);
    try {
      // Still loading the checklist: leave without template changes rather than wait
      if (ready) applyTemplateChanges(detail, lines);
    } catch (e) {
      // The transaction rolled back, so the template is as it was; say why and let them try again
      setBusy(false);
      Alert.alert("Couldn't update the template", e instanceof Error ? e.message : String(e));
      return;
    }
    onDone();
  };

  const timeline = (
    <View className="relative gap-2" style={{ paddingLeft: 22 }}>
      <View className="absolute bg-[#3a3a39]" style={{ left: 5, top: 16, bottom: 16, width: 2 }} />
      {sortLayout(detail.exercises).map(we => {
        const skipped = countById.get(we.id)?.status === "skipped";
        const kind = we.exercise.kind as ExerciseKind;
        const today = we.sets.filter(s => !s.skipped).map(toDraft);
        const vs = skipped ? null : vsLastTime(today, lastByWe.get(we.id), kind);
        return (
          <View
            key={we.id}
            className="gap-0.5 px-3 py-2.5 rounded-[14px]"
            style={{ backgroundColor: CARD, opacity: skipped ? 0.55 : 1 }}
          >
            <View
              className="absolute rounded-full size-3"
              style={{ left: -21, top: 16, backgroundColor: skipped ? "#5a5a5e" : color }}
            />
            <View className="flex-row items-center gap-2">
              <P className="flex-1 text-[16px] text-white" fontFamily="Rubik-SemiBold">
                {we.exercise.name}
              </P>
              {vs && <VsBadge vs={vs} />}
            </View>
            <P className="text-[14px] text-[#a1a1a6]" numberOfLines={2}>
              {skipped
                ? "skipped"
                : setsLine(today, kind, we.exercise.loadStyle as LoadStyle, bandNames)}
            </P>
          </View>
        );
      })}
    </View>
  );

  const checklist = (
    <View className="px-3 py-1 rounded-[14px]" style={{ backgroundColor: CARD }}>
      {lines.map((line, i) => (
        <Pressable
          key={i}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: line.checked }}
          onPress={() =>
            setLines(ls => ls.map((l, j) => (j === i ? { ...l, checked: !l.checked } : l)))
          }
          className="flex-row items-center gap-3 min-h-[48px]"
        >
          <Ionicons
            name={line.checked ? "checkbox" : "square-outline"}
            size={24}
            color={line.checked ? "#0A84FF" : MUTED}
          />
          <View className="flex-1 py-2">
            <P className="text-[16px]">
              {line.type === "order"
                ? orderLineText(line.moves, name)
                : line.type === "supersets"
                  ? supersetLineText(line, name)
                  : diffLineText(line, name(line.exerciseId), pastAdds.get(line.exerciseId))}
            </P>
            {line.type === "remove" && (
              <P className="text-[13px] text-[#8e8e93]">
                {removeReason(detail.exercises.find(e => e.exerciseId === line.exerciseId)?.status)}
              </P>
            )}
          </View>
        </Pressable>
      ))}
    </View>
  );

  const sections: Section[] = [
    {
      key: "rpe",
      title: "How hard was it?",
      body: (
        <RpePicker
          value={rpe}
          onChange={n => {
            setRpe(n);
            updateWorkout(workout.id, { rpe: n });
          }}
        />
      ),
    },
    {
      key: "stats",
      body: (
        <View className="flex-row gap-2">
          <Tile value={clock} label="time" />
          <Tile value={`${done}/${planned}`} label="sets" />
          <Tile value={formatVolume(volume)} label="volume" />
        </View>
      ),
    },
    // Badges and PRs go here once achievements exist; until then the section stays hidden
    { key: "achievements", title: "Achievements", body: null },
    { key: "exercises", title: "vs last time", body: timeline },
    { key: "template", title: "Update template?", body: lines.length ? checklist : null },
    {
      key: "note",
      title: "Note",
      body: workout.note ? <P className="text-[15px] text-[#a1a1a6]">{workout.note}</P> : null,
    },
  ];

  const subtitle = [
    format(new Date(workout.startedAt), "EEE d MMM"),
    workout.bodyweightKg != null ? `${workout.bodyweightKg} kg` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={headBack}
    >
      <ReportRoot>
        <View className="flex-1 bg-background">
          <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
            <View
              className="overflow-hidden rounded-b-[28px] px-5 pb-6"
              style={{ backgroundColor: color, paddingTop: insets.top + 8 }}
            >
              <HeroBackdrop />
              <View className="flex-row">
                <HeroIconButton
                  icon="chevron-down"
                  label="Back to the workout"
                  onPress={headBack}
                />
              </View>
              <P
                className="mt-4 text-[13px] uppercase tracking-wider text-white/85"
                fontFamily="Rubik-Bold"
              >
                Workout done
              </P>
              <P
                className="text-[32px] leading-[38px] text-white"
                fontFamily="Rubik-ExtraBold"
                numberOfLines={2}
                accessibilityRole="header"
              >
                {title}
              </P>
              <View className="flex-row flex-wrap items-center mt-1 gap-x-2">
                <P className="text-[15px] text-white/90" fontFamily="Rubik-Medium">
                  {subtitle}
                </P>
                {workout.readiness != null && (
                  // A dark backing so every battery colour reads on any preset colour, as in the hero
                  <View
                    className="justify-center px-3 h-8 rounded-full"
                    style={{ backgroundColor: "rgba(0,0,0,0.25)" }}
                  >
                    <ReadinessBadge
                      value={workout.readiness}
                      textClassName="text-[15px] text-white"
                      fontFamily="Rubik-Medium"
                    />
                  </View>
                )}
              </View>
              {celebrate && (
                <View style={{ position: "absolute", right: 72, top: insets.top + 64 }}>
                  <Confetti accent="#FFFFFF" onDone={() => setCelebrate(false)} />
                </View>
              )}
            </View>
            <View className="gap-6 px-4 mt-5">
              {sections
                .filter(s => s.body != null)
                .map(s => (
                  <SectionView key={s.key} title={s.title}>
                    {s.body}
                  </SectionView>
                ))}
            </View>
          </ScrollView>
          {/* The status bar is see-through: keep the page from scrolling visibly behind it */}
          <View
            pointerEvents="none"
            className="absolute top-0 left-0 right-0"
            style={{ height: insets.top, backgroundColor: color }}
          />
          <View className="px-4 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
            <RealButton
              variant="success"
              icon="arrow-back"
              title="Head back"
              disabled={busy}
              onPress={headBack}
            />
          </View>
        </View>
      </ReportRoot>
    </Modal>
  );
};
