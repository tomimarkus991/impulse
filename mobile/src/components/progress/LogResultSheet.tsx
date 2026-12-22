import { Icon } from "../ui/Icon";
import { format, isToday } from "date-fns";
import { router } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import Animated, { Easing, FadeIn } from "react-native-reanimated";
import { exerciseInfo } from "../../db/exerciseInfo";
import { loadEquipment } from "../../db/equipment";
import { createExercise, loadExercises } from "../../db/exercises";
import { exerciseSettings } from "../../db/exerciseSettings";
import { saveResult } from "../../db/logResult";
import type { LoadStyle, SelectEquipment, SelectExercise } from "../../db/types";
import { timeStepFor } from "../../workout/loadCard";
import { usesBar } from "../../workout/plates";
import { startSettings, type SetSettings } from "../../workout/settings";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { ExerciseForm } from "../exercises/ExerciseForm";
import { ExercisePicker } from "../exercises/ExercisePicker";
import { KgPicker } from "../templates/KgPicker";
import { BandChips } from "../workout/LoadPanel";
import { SettingsStrip } from "../workout/SettingsStrip";
import { P } from "../P";
import { toNumber } from "../ui/Field";
import { RealButton } from "../ui/RealButton";
import { useStepNudge } from "../ui/RollingNumber";
import { Sheet } from "../ui/Sheet";
import { StepButton } from "../ui/StepButton";
import { DayCalendar } from "../ui/DayCalendar";

const atNoon = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
// Only reps and time results can be logged
const loggable = (all: SelectExercise[]) => all.filter(e => e.kind === "reps" || e.kind === "time");
const startFor = (kind: string) => (kind === "time" ? 10 : 1);
const enter = FadeIn.duration(180).easing(Easing.out(Easing.cubic));

type Panel = "kg" | "band" | null;

/** A labelled row that opens a picker: the label left, the value and › right */
export const FieldRow = ({
  label,
  value,
  onPress,
}: {
  label: string;
  value: string;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={`${label}: ${value}`}
    onPress={onPress}
    className="flex-row items-center justify-between bg-[#2c2c2b] rounded-xl px-3.5 py-3 gap-3"
  >
    <P className="text-[16px] text-[#a1a1a6]">{label}</P>
    <P className="text-[16px] text-white flex-shrink text-right" numberOfLines={1}>
      {value} ›
    </P>
  </Pressable>
);

/** "+ Added kg" / "+ Band": the picked value with an × once set */
const LoadButton = ({
  title,
  picked,
  open,
  onPress,
  onClear,
}: {
  title: string;
  picked: string | null;
  open: boolean;
  onPress: () => void;
  onClear: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityState={{ expanded: open }}
    accessibilityLabel={picked ?? title}
    onPress={onPress}
    className="flex-1 flex-row items-center justify-center gap-2 rounded-xl px-3 py-3"
    style={{
      backgroundColor: "#2c2c2b",
      borderWidth: 1,
      borderColor: open ? "#0A84FF" : "#2c2c2b",
    }}
  >
    <P
      className="text-[15px] flex-shrink"
      style={{ color: picked ? "#0A84FF" : "#E5E5E7" }}
      fontFamily="Rubik-Medium"
      numberOfLines={1}
    >
      {picked ?? title}
    </P>
    {picked && (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Clear"
        hitSlop={10}
        onPress={onClear}
      >
        <Icon name="clear" size={18} color="#8e8e93" />
      </Pressable>
    )}
  </Pressable>
);

/**
 * A result done outside a workout (spec 1.4): one exercise, a date (today or earlier), reps or
 * seconds, optional added kg or bands (not both) and a note. Saved as a log-source workout.
 */
export const LogResultSheet = ({
  exerciseId,
  onClose,
  onSaved,
}: {
  /** Picked already, when opened from that exercise's page */
  exerciseId?: string;
  onClose: () => void;
  onSaved: () => void;
}) => {
  const [exercises, setExercises] = useState<SelectExercise[]>([]);
  const [bands, setBands] = useState<SelectEquipment[]>([]);
  const [exercise, setExercise] = useState<SelectExercise | null>(null);
  const [picking, setPicking] = useState(false);
  const pickerBack = useRef<(() => boolean) | null>(null);
  const formBack = useRef<(() => boolean) | null>(null);
  const [creatingName, setCreatingName] = useState<string | null>(null);
  const [date, setDate] = useState(() => new Date());
  const [pickingDate, setPickingDate] = useState(false);
  const kind = exercise?.kind ?? "reps";
  const [text, setText] = useState(String(startFor(kind)));
  useEffect(() => {
    loadExercises().then(all => {
      const usable = loggable(all);
      setExercises(usable);
      const given = exerciseId ? usable.find(e => e.id === exerciseId) : undefined;
      if (given) {
        setExercise(given);
        setText(String(startFor(given.kind)));
      }
    });
    loadEquipment().then(all => setBands(all.filter(b => !b.archived)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const parsed = toNumber(text);
  const value = parsed != null ? Math.round(parsed) : 0;
  const [loadKg, setLoadKgState] = useState<number | null>(null);
  // The kg as of now: the picker saves after a pause, so its last step can land after Save's press
  const kgNow = useRef<number | null>(null);
  const setLoadKg = (kg: number | null) => {
    kgNow.current = kg;
    setLoadKgState(kg);
  };
  const [bandIds, setBandIds] = useState<string[]>([]);
  const [panel, setPanel] = useState<Panel>(null);
  const [note, setNote] = useState("");
  // Spec 26: the exercise's settings, each list on its first option and numbers empty to start
  const settings = useMemo(() => (exercise ? exerciseSettings(exercise) : []), [exercise]);
  const [settingValues, setSettingValues] = useState<SetSettings>({});
  useEffect(() => setSettingValues(startSettings(settings, [], [])), [settings]);

  const stepBy = kind === "time" ? timeStepFor(exercise?.timeStepSec ?? null, value) : 1;
  const { style: nudgeStyle, nudge } = useStepNudge();
  const step = (dir: 1 | -1) => {
    nudge(dir);
    setText(t => String(Math.max(1, Math.round(toNumber(t) ?? 0) + dir * stepBy)));
  };

  const pick = (e: SelectExercise) => {
    // A different kind starts over at its own first value
    if (e.kind !== kind) setText(String(startFor(e.kind)));
    setExercise(e);
    setPicking(false);
  };

  const bandNames = useMemo(() => new Map(bands.map(b => [b.id, b.name])), [bands]);
  const kgText = loadKg != null ? `+${loadKg} kg` : null;
  const bandText = bandIds.length
    ? bandIds.map(id => bandNames.get(id) ?? "Band").join(" + ")
    : null;
  const loadStyle = (exercise?.loadStyle ?? "bodyweight") as LoadStyle;
  const onBar = !!exercise && usesBar(loadStyle, exerciseInfo(exercise).equipment);

  const canSave = !!exercise && value >= 1;
  const write = () => {
    if (!exercise || value < 1) return;
    const kg = kgNow.current;
    saveResult({
      exerciseId: exercise.id,
      perSide: exercise.perSide,
      kind: exercise.kind as "reps" | "time",
      loadStyle: exercise.loadStyle as LoadStyle,
      date: atNoon(date),
      value,
      loadKg: kg,
      // Kg and bands don't mix: a kg picked last clears the bands
      bands: kg != null ? [] : bandIds.map(equipmentId => ({ equipmentId, wraps: 1 as const })),
      note: note.trim() || null,
      settings: settingValues,
    });
    onSaved();
  };
  // With the kg picker open, Save closes it first: its unmount hands over a kg still waiting to
  // save, and this effect runs after that
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (saving) write();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saving]);
  const save = () => {
    if (!canSave || saving) return;
    if (panel === "kg") {
      setPanel(null);
      setSaving(true);
    } else write();
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      tall
      // The picker and the form each scroll themselves
      fill={picking}
      // Back or a drag down steps through the create form's pages, then leaves it for the picker,
      // then the picker for the form
      stepBack={() => {
        if (!picking) return false;
        if (creatingName !== null) {
          if (!formBack.current?.()) setCreatingName(null);
          return true;
        }
        if (!pickerBack.current?.()) setPicking(false);
        return true;
      }}
    >
      {picking && creatingName !== null ? (
        <ExerciseForm
          initialName={creatingName}
          backRef={formBack}
          onCancel={() => setCreatingName(null)}
          onSave={async (input, image) => {
            const created = await createExercise(input, image);
            setCreatingName(null);
            setExercises(loggable(await loadExercises()));
            // A kind that can't be logged stays out of the picker, so it isn't picked either
            if (loggable([created]).length) pick(created);
          }}
        />
      ) : picking ? (
        <Animated.View entering={enter} style={{ flex: 1 }}>
          <ExercisePicker
            backRef={pickerBack}
            exercises={exercises}
            addedIds={exercise ? [exercise.id] : []}
            header={
              <P className="text-xl" fontFamily="Rubik-SemiBold">
                Pick an exercise
              </P>
            }
            // One pick: tapping the picked one again keeps it
            onToggle={(e, adding) => (adding ? pick(e) : setPicking(false))}
            onCreate={setCreatingName}
          />
        </Animated.View>
      ) : (
        <Animated.View entering={enter} className="gap-3">
          <P className="text-[20px]" fontFamily="Rubik-SemiBold">
            Log result
          </P>
          <FieldRow
            label="Exercise"
            value={exercise?.name ?? "Pick one"}
            onPress={() => setPicking(true)}
          />
          <FieldRow
            label="Date"
            value={isToday(date) ? "Today" : format(date, "d MMM yyyy")}
            onPress={() => setPickingDate(open => !open)}
          />
          {pickingDate && (
            <DayCalendar
              value={date}
              onPick={picked => {
                setPickingDate(false);
                setDate(picked);
              }}
            />
          )}

          <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6] mt-1">
            {kind === "time" ? "Seconds" : "Reps"}
          </P>
          <View className="flex-row items-center justify-between">
            <StepButton
              icon="remove"
              label={kind === "time" ? `${stepBy} seconds less` : "1 rep less"}
              size={56}
              disabled={value <= 1}
              onStep={() => step(-1)}
            />
            <Animated.View style={nudgeStyle} className="flex-1 items-center">
              <TextInput
                accessibilityLabel={kind === "time" ? "Seconds" : "Reps"}
                keyboardType="number-pad"
                selectTextOnFocus
                value={text}
                onChangeText={setText}
                onEndEditing={() => setText(String(Math.max(0, value)))}
                className="text-[56px] text-white text-center min-w-[120px]"
                style={[
                  inputTextStyle,
                  {
                    fontFamily: "Rubik-ExtraBold",
                    fontVariant: ["tabular-nums"],
                    lineHeight: 64,
                    height: 64,
                  },
                ]}
              />
            </Animated.View>
            <StepButton
              icon="add"
              label={kind === "time" ? `${stepBy} seconds more` : "1 rep more"}
              size={56}
              onStep={() => step(1)}
            />
          </View>

          {settings.length > 0 && (
            <SettingsStrip settings={settings} values={settingValues} onChange={setSettingValues} />
          )}

          <View className="flex-row gap-2">
            <LoadButton
              title="+ Added kg"
              picked={kgText}
              open={panel === "kg"}
              onPress={() => setPanel(p => (p === "kg" ? null : "kg"))}
              onClear={() => {
                setLoadKg(null);
                setPanel(null);
              }}
            />
            <LoadButton
              title="+ Band"
              picked={bandText}
              open={panel === "band"}
              onPress={() => setPanel(p => (p === "band" ? null : "band"))}
              onClear={() => {
                setBandIds([]);
                setPanel(null);
              }}
            />
          </View>
          {panel === "kg" && (
            <Animated.View entering={enter}>
              <KgPicker
                value={loadKg}
                style={loadStyle}
                onBar={onBar}
                onChange={kg => {
                  const next = kg != null && kg > 0 ? kg : null;
                  setLoadKg(next);
                  // Kg and bands don't mix, as in a routine
                  if (next != null) setBandIds([]);
                }}
              />
            </Animated.View>
          )}
          {panel === "band" && (
            <Animated.View entering={enter}>
              <BandChips
                bands={bands}
                value={{
                  loadKg: null,
                  bands: bandIds.map(equipmentId => ({ equipmentId, wraps: 1 as const })),
                }}
                onChange={load => {
                  const ids = load.bands.map(b => b.equipmentId);
                  setBandIds(ids);
                  if (ids.length) setLoadKg(null);
                }}
                onAddBands={() => {
                  onClose();
                  router.push("/equipment");
                }}
              />
            </Animated.View>
          )}

          <TextInput
            accessibilityLabel="Note"
            placeholder="Note"
            placeholderTextColor="#6b6b6e"
            value={note}
            onChangeText={setNote}
            multiline
            className="bg-[#2c2c2b] rounded-xl px-3.5 py-3 text-[16px] text-white"
            style={{ fontFamily: "Rubik-Medium", minHeight: 48, textAlignVertical: "top" }}
          />
          <RealButton title="Save result" disabled={!canSave} onPress={save} />
        </Animated.View>
      )}
    </Sheet>
  );
};
