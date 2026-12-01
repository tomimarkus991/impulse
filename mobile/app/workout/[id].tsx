import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActionSheetIOS, Alert, Platform, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { EquipmentForm } from "../../src/components/equipment/EquipmentForm";
import { ExercisePicker } from "../../src/components/exercises/ExercisePicker";
import { P } from "../../src/components/P";
import { Field, toNumber } from "../../src/components/ui/Field";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { Sheet } from "../../src/components/ui/Sheet";
import { CardHandlers, ExerciseCard } from "../../src/components/workout/ExerciseCard";
import { FinishSheet } from "../../src/components/workout/FinishSheet";
import { RestBar } from "../../src/components/workout/RestBar";
import { SetEditor } from "../../src/components/workout/SetEditor";
import { createEquipment, loadEquipment } from "../../src/db/equipment";
import { loadExercises } from "../../src/db/exercises";
import type { ExerciseKind, LoadStyle, SelectEquipment, SelectExercise } from "../../src/db/types";
import { deleteWorkout } from "../../src/db/workouts";
import {
  addSessionExercise,
  confirmSet,
  deleteSet,
  loadHistory,
  loadSession,
  SessionDetail,
  SessionExercise,
  skipSessionExercise,
  updateSessionExerciseNote,
  updateSet,
  updateWorkout,
  updateWorkoutBodyweight,
} from "../../src/db/workoutSession";
import { useEvent } from "../../src/hooks/EventContext";
import { pickLastEntry } from "../../src/workout/ghostValues";
import { afterConfirm } from "../../src/workout/restTimer";
import { clearRestTimer, startRestTimer } from "../../src/workout/restTimerStore";
import { sortLayout } from "../../src/workout/templateLayout";
import { SECTION_LABEL, SECTIONS } from "../../src/workout/labels";
import type { SetDraft } from "../../src/workout/types";

type Editing = { we: SessionExercise; setId?: string; draft: SetDraft | null };

export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { presets, reloadWorkoutStatus } = useEvent();
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [lastByWe, setLastByWe] = useState<Map<string, SetDraft[]>>(new Map());
  const [bands, setBands] = useState<SelectEquipment[]>([]);
  const [exercises, setExercises] = useState<SelectExercise[]>([]);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [addingBands, setAddingBands] = useState(false);
  const [picking, setPicking] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [noteFor, setNoteFor] = useState<{ we: SessionExercise; mode: "note" | "skip" } | null>(
    null
  );
  const [noteText, setNoteText] = useState("");

  const reload = useCallback(async () => {
    const d = await loadSession(id);
    setDetail(d);
    if (!d) return;
    const history = await loadHistory(
      [...new Set(d.exercises.map(e => e.exerciseId))],
      d.workout.id
    );
    setLastByWe(
      new Map(
        d.exercises.map(we => [
          we.id,
          pickLastEntry(history.get(we.exerciseId) ?? [], d.workout.presetId)?.sets ?? [],
        ])
      )
    );
  }, [id]);

  useEffect(() => {
    reload();
  }, [reload]);

  // Also after coming back from the library, where "+ Exercise → Create" sends the user
  useFocusEffect(
    useCallback(() => {
      loadEquipment().then(setBands);
      loadExercises().then(setExercises);
    }, [])
  );

  const activeBands = bands.filter(b => !b.archived);
  const bandNames = useMemo(() => new Map(bands.map(b => [b.id, b.name])), [bands]);

  if (!detail) return <SafeAreaView className="flex-1 bg-background" />;
  const { workout } = detail;
  const editable = workout.status !== "cancelled";
  const isActive = workout.status === "active";
  const title = presets.find(p => p.id === workout.presetId)?.title ?? "Workout";
  const sorted = sortLayout(detail.exercises);

  const save = async (we: SessionExercise, draft: SetDraft, setId?: string) => {
    const loadStyle = we.exercise.loadStyle as LoadStyle;
    if (setId) {
      updateSet(setId, draft, loadStyle, workout.bodyweightKg);
    } else {
      confirmSet(we.id, draft, loadStyle, workout.bodyweightKg);
      if (isActive) {
        const next = afterConfirm(detail.exercises, we.id);
        setHighlighted(next.kind === "next" ? next.workoutExerciseId : null);
        if (next.kind === "timer")
          await startRestTimer(next.seconds, we.id, `Next: ${we.exercise.name}`);
        else await clearRestTimer();
      }
    }
    setEditing(null);
    reload();
  };

  const handlers: CardHandlers = {
    onConfirmGhost: (we, ghost) => save(we, ghost),
    onOpenRow: (we, row) => setEditing({ we, setId: row.setId, draft: row.draft }),
    onAddSet: we =>
      setEditing({ we, draft: we.sets.length ? null : (lastByWe.get(we.id)?.[0] ?? null) }),
    onMenu: we => {
      const actions = ["Edit note", "Skip exercise", "Cancel"];
      const pick = (i: number) => {
        if (i === 0 || i === 1) {
          setNoteText(i === 0 ? (we.note ?? "") : "");
          setNoteFor({ we, mode: i === 0 ? "note" : "skip" });
        }
      };
      if (Platform.OS === "ios")
        ActionSheetIOS.showActionSheetWithOptions({ options: actions, cancelButtonIndex: 2 }, pick);
      else
        Alert.alert(we.exercise.name, undefined, [
          { text: actions[0], onPress: () => pick(0) },
          { text: actions[1], onPress: () => pick(1) },
          { text: actions[2], style: "cancel" },
        ]);
    },
  };

  // Group cards: consecutive members of one superset in one section share a card
  const cards: SessionExercise[][] = [];
  for (const we of sorted) {
    const prev = cards.at(-1);
    if (
      prev &&
      we.supersetGroup &&
      prev[0].supersetGroup === we.supersetGroup &&
      prev[0].section === we.section
    )
      prev.push(we);
    else cards.push([we]);
  }

  const discard = () =>
    Alert.alert("Discard this workout?", "All its sets are deleted. The calendar event stays.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: async () => {
          await clearRestTimer();
          deleteWorkout(workout.id);
          reloadWorkoutStatus();
          router.back();
        },
      },
    ]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader
        title={title}
        right={
          isActive ? (
            <Pressable
              onPress={() => setFinishing(true)}
              className="px-3.5 h-11 justify-center rounded-full bg-[#14532d]"
            >
              <P className="text-base text-white" fontFamily="Rubik-SemiBold">
                Finish
              </P>
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView
        contentContainerClassName="gap-3 px-5 pt-2 pb-10"
        keyboardShouldPersistTaps="handled"
      >
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Field
              label="Bodyweight kg"
              keyboardType="decimal-pad"
              defaultValue={workout.bodyweightKg?.toString() ?? ""}
              onEndEditing={async e => {
                await updateWorkoutBodyweight(detail, toNumber(e.nativeEvent.text));
                reload();
              }}
            />
          </View>
          <View className="flex-[2]">
            <Field
              label="Program"
              defaultValue={workout.programLabel ?? ""}
              onEndEditing={e =>
                updateWorkout(workout.id, { programLabel: e.nativeEvent.text.trim() || null })
              }
            />
          </View>
        </View>

        {SECTIONS.map(section => {
          const sectionCards = cards.filter(c => c[0].section === section);
          if (!sectionCards.length) return null;
          return (
            <View key={section} className="gap-2">
              <P className="pt-3 text-[13px] uppercase tracking-wider text-[#a1a1a6]">
                {SECTION_LABEL[section]}
              </P>
              {sectionCards.map(members => (
                <ExerciseCard
                  key={members[0].id}
                  members={members}
                  lastByExercise={lastByWe}
                  bandNames={bandNames}
                  highlightedId={highlighted}
                  editable={editable}
                  handlers={handlers}
                />
              ))}
            </View>
          );
        })}

        <Field
          label="Session note"
          multiline
          defaultValue={workout.note ?? ""}
          onEndEditing={e => updateWorkout(workout.id, { note: e.nativeEvent.text.trim() || null })}
        />

        {editable && (
          <View className="flex-row gap-2.5">
            <Pressable
              onPress={() => setPicking(true)}
              className="flex-row items-center justify-center flex-1 gap-2 h-[52px] rounded-[14px] bg-[#2c2c2b]"
            >
              <Ionicons name="add" size={18} color="#E5E5E7" />
              <P className="text-base">Exercise</P>
            </Pressable>
            {isActive && (
              <Pressable
                onPress={discard}
                className="items-center justify-center px-4 h-[52px] rounded-[14px] bg-[#3a2321]"
              >
                <P className="text-base text-[#ff6961]">Discard</P>
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>

      {isActive && <RestBar />}

      {editing && (
        <SetEditor
          visible
          title={editing.we.exercise.name}
          kind={editing.we.exercise.kind as ExerciseKind}
          perSide={editing.we.exercise.perSide}
          initial={editing.draft}
          bands={activeBands}
          onSave={draft => save(editing.we, draft, editing.setId)}
          onDelete={
            editing.setId
              ? () => {
                  deleteSet(editing.setId!);
                  setEditing(null);
                  reload();
                }
              : undefined
          }
          onClose={() => setEditing(null)}
          onAddBands={() => setAddingBands(true)}
        />
      )}

      <Sheet visible={addingBands} onClose={() => setAddingBands(false)}>
        <EquipmentForm
          onCancel={() => setAddingBands(false)}
          onSave={async input => {
            await createEquipment(input, Math.max(-1, ...bands.map(b => b.position)) + 1);
            setBands(await loadEquipment());
            setAddingBands(false);
          }}
        />
      </Sheet>

      <Sheet visible={picking} onClose={() => setPicking(false)} tall>
        <View className="h-[600px]">
          <ExercisePicker
            exercises={exercises}
            onPick={async e => {
              await addSessionExercise(
                workout.id,
                e.id,
                Math.max(
                  -1,
                  ...detail.exercises.filter(x => x.section === "main").map(x => x.position)
                ) + 1
              );
              setPicking(false);
              reload();
            }}
            onCreate={() => {
              setPicking(false);
              router.push("/exercises");
            }}
          />
        </View>
      </Sheet>

      <Sheet visible={noteFor !== null} onClose={() => setNoteFor(null)}>
        <P className="text-xl" fontFamily="Rubik-SemiBold">
          {noteFor?.mode === "skip" ? `Skip ${noteFor.we.exercise.name}` : "Note"}
        </P>
        <Field
          label={noteFor?.mode === "skip" ? "Reason (optional)" : "Note"}
          value={noteText}
          onChangeText={setNoteText}
          autoFocus
          multiline
        />
        <Pressable
          onPress={async () => {
            if (!noteFor) return;
            if (noteFor.mode === "skip") await skipSessionExercise(noteFor.we.id, noteText);
            else await updateSessionExerciseNote(noteFor.we.id, noteText);
            setNoteFor(null);
            reload();
          }}
          className="items-center justify-center h-[52px] rounded-[14px] bg-primary"
        >
          <P className="text-base text-white" fontFamily="Rubik-SemiBold">
            Save
          </P>
        </Pressable>
      </Sheet>

      {finishing && (
        <FinishSheet
          detail={detail}
          onClose={() => setFinishing(false)}
          onFinished={async () => {
            await clearRestTimer();
            setFinishing(false);
            reloadWorkoutStatus();
            reload();
          }}
        />
      )}
    </SafeAreaView>
  );
}
