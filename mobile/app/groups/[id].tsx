import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { ExerciseForm } from "../../src/components/exercises/ExerciseForm";
import { ExerciseSheet } from "../../src/components/exercises/ExerciseSheet";
import { RestBanner } from "../../src/components/workout/WorkoutHero";
import { ExercisePicker } from "../../src/components/exercises/ExercisePicker";
import { AddToRoutinesSheet } from "../../src/components/groups/AddToRoutinesSheet";
import { NameSheet } from "../../src/components/groups/NameSheet";
import { P } from "../../src/components/P";
import { BulkEditSheet } from "../../src/components/templates/BulkEditSheet";
import { TemplateItemCard } from "../../src/components/templates/TemplateItemCard";
import { AskSheet } from "../../src/components/ui/AskSheet";
import { Icon } from "../../src/components/ui/Icon";
import { MENU_TINT, PopoverMenu } from "../../src/components/ui/PopoverMenu";
import { RealButton } from "../../src/components/ui/RealButton";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { Sheet } from "../../src/components/ui/Sheet";
import { type Toast, WorkoutToast } from "../../src/components/workout/WorkoutToast";
import {
  addGroupItems,
  deleteGroup,
  type GroupDetail,
  type GroupItemPatch,
  loadGroup,
  removeGroupFromRoutine,
  removeGroupItem,
  renameGroup,
  reorderGroupItems,
  setGroupSection,
  updateGroupItem,
  updateGroupItems,
} from "../../src/db/exerciseGroups";
import { createExercise, loadExercises } from "../../src/db/exercises";
import { loadPresets } from "../../src/db/presets";
import type {
  Section,
  SelectExercise,
  SelectExerciseGroup,
  SelectExerciseGroupItem,
  SelectTemplateItem,
} from "../../src/db/types";
import { isRestPreset, otherPresets, pinnedPresets, visiblePresets } from "../../src/utils/presets";
import { bulkPatch, type BulkFields } from "../../src/workout/bulkEdit";
import { SECTION_LABEL, SECTIONS } from "../../src/workout/labels";
import { removeFromGroupText } from "../../src/workout/groupSelection";
import { rowKind } from "../../src/workout/timedRows";

const PURPLE = "#BF5AF2";
const LABEL = "text-[13px] uppercase tracking-wider text-[#a1a1a6]";

/**
 * A group row in the shape the routine's card takes. The template-only fields stay empty: kg and
 * bands are per routine, and the card hides them (planningOnly).
 */
const asCardItem = (
  item: SelectExerciseGroupItem,
  group: SelectExerciseGroup
): SelectTemplateItem => ({
  id: item.id,
  presetId: 0,
  exerciseId: item.exerciseId,
  position: item.position,
  section: group.section,
  supersetGroup: item.supersetGroup,
  sets: item.sets,
  targetMin: item.targetMin,
  targetMax: item.targetMax,
  restSec: item.restSec,
  note: item.note,
  loadKg: null,
  setLoadsKg: null,
  bands: null,
  targetChangedAt: null,
  targetHintSeenAt: null,
  stepSeenAt: null,
  timed: item.timed,
  groupId: group.id,
  groupItemId: item.id,
});

/** Only what a group plans; the card's kg, bands and section don't reach it */
const planningFieldsOnly = (changes: Partial<SelectTemplateItem>): GroupItemPatch => {
  const patch: GroupItemPatch = {};
  if ("sets" in changes && changes.sets != null) patch.sets = changes.sets;
  if ("targetMin" in changes) patch.targetMin = changes.targetMin ?? null;
  if ("targetMax" in changes) patch.targetMax = changes.targetMax ?? null;
  if ("restSec" in changes) patch.restSec = changes.restSec ?? null;
  if ("note" in changes) patch.note = changes.note ?? null;
  return patch;
};

/** A timed row's card reads its exercise as time only (warm-up timer), as in the routine editor */
const timedExercise = (e: SelectExercise | undefined, timed: boolean) =>
  e && timed ? { ...e, kind: "time" } : e;

const exercisesText = (n: number) => `${n} ${n === 1 ? "exercise" : "exercises"}`;

const routinesText = (n: number) => `${n} ${n === 1 ? "routine" : "routines"}`;

const NO_BANDS = new Map<string, string>();

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [detail, setDetail] = useState<GroupDetail | null>(null);
  const [exercises, setExercises] = useState<SelectExercise[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sectionMenu, setSectionMenu] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  // The group row whose Remove waits on the "gone from every routine" question
  const [askRemove, setAskRemove] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [creatingName, setCreatingName] = useState<string | null>(null);
  const pickerBack = useRef<(() => boolean) | null>(null);
  const formBack = useRef<(() => boolean) | null>(null);
  // The routines to pick from while the Add to routines sheet is open
  const [addingTo, setAddingTo] = useState<{ id: number; title: string; color: string }[] | null>(
    null
  );
  const [toast, setToast] = useState<Toast | null>(null);
  const toastId = useRef(0);
  // Select mode: tick several rows, then Edit changes them together (as in a routine)
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkEditing, setBulkEditing] = useState(false);
  const [bulkOpens, setBulkOpens] = useState(0);
  // The exercise whose info page is open (a card's "About this exercise")
  const [infoFor, setInfoFor] = useState<SelectExercise | null>(null);
  // The toast rises from the bottom, clear of the header's back button
  const insets = useSafeAreaInsets();
  // Leaves once: a reload after the group is gone and Delete's own back would go back twice
  const left = useRef(false);

  const reload = useCallback(() => {
    const next = loadGroup(id);
    if (next) return setDetail(next);
    if (!left.current) {
      left.current = true;
      router.back();
    }
  }, [id]);
  // On focus too: an edit in a routine changes the group
  useFocusEffect(reload);

  const reloadExercises = useCallback(async () => setExercises(await loadExercises()), []);
  useEffect(() => {
    reloadExercises();
  }, [reloadExercises]);
  const byId = useMemo(() => new Map(exercises.map(e => [e.id, e])), [exercises]);

  if (!detail) return <SafeAreaView className="flex-1 bg-background" />;
  // Over the picker while it is open, so "created" shows there
  const toastView = toast && (
    <WorkoutToast
      key={toast.id}
      toast={toast}
      bottom={insets.bottom + 16}
      onDone={() => setToast(t => (t?.id === toast.id ? null : t))}
    />
  );
  const { group, items, routines } = detail;

  const move = (index: number, dir: -1 | 1) => {
    const ids = items.map(i => i.id);
    [ids[index], ids[index + dir]] = [ids[index + dir], ids[index]];
    reorderGroupItems(group.id, ids);
    reload();
  };

  const endSelect = () => {
    setSelecting(false);
    setSelected([]);
  };
  const cardItems = items.map(i => asCardItem(i, group));
  const selectedCards = cardItems.filter(i => selected.includes(i.id));
  const kindOf = (item: SelectTemplateItem) =>
    rowKind(byId.get(item.exerciseId)?.kind ?? "reps", item.timed);
  const applyBulk = (fields: BulkFields) => {
    const list = selectedCards;
    setBulkEditing(false);
    updateGroupItems(
      list.map(i => ({ id: i.id, patch: planningFieldsOnly(bulkPatch(i, kindOf(i), fields)) }))
    );
    endSelect();
    reload();
    setToast({
      id: toastId.current++,
      title: `${exercisesText(list.length)} updated`,
      detail: routines.length ? `In ${routinesText(routines.length)}` : group.name,
    });
  };

  const removeNow = (itemId: string) => {
    removeGroupItem(itemId);
    setOpenId(null);
    reload();
  };
  // It leaves every routine using the group, so a group in routines asks first
  const remove = (itemId: string) => (routines.length ? setAskRemove(itemId) : removeNow(itemId));

  /** Fixed defaults: a group has no routine or kg to set up from; its card opens to set targets */
  const add = (exercise: SelectExercise) => {
    const [added] = addGroupItems(group.id, [
      {
        exerciseId: exercise.id,
        sets: 3,
        targetMin: null,
        targetMax: null,
        restSec: null,
        note: null,
        supersetGroup: null,
        timed: false,
      },
    ]);
    setOpenId(added ?? null);
    reload();
  };
  const removeLatest = (exercise: SelectExercise) => {
    const latest = items.filter(i => i.exerciseId === exercise.id).at(-1);
    if (latest) remove(latest.id);
  };

  /** In the routine list's order; Rest is a day off, not a routine to put exercises in */
  const openAddTo = async () => {
    const visible = visiblePresets(await loadPresets()).filter(p => !isRestPreset(p));
    setAddingTo([...pinnedPresets(visible), ...otherPresets(visible)]);
  };

  const closePicker = () => {
    setPicking(false);
    setCreatingName(null);
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader
        title={group.name}
        right={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Group menu"
            onPress={() => setMenuOpen(true)}
            className="items-center justify-center rounded-full size-11 bg-[#2c2c2b]"
          >
            <Icon name="more" size={20} />
          </Pressable>
        }
      />
      {/* Shrinks the list above the keyboard, so a focused note scrolls into view */}
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <ScrollView
          contentContainerClassName="gap-3 px-5 pt-3 pb-12"
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-row">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Section: ${SECTION_LABEL[group.section as Section]}`}
              onPress={() => setSectionMenu(true)}
              className="flex-row items-center gap-1 rounded-[10px] bg-[#2c2c2b] px-2.5 py-1.5 active:opacity-70"
            >
              <P className="text-[15px]" fontFamily="Rubik-Medium">
                {SECTION_LABEL[group.section as Section]}
              </P>
              <Icon name="chevron-down" size={14} color="#a1a1a6" />
            </Pressable>
          </View>

          <View className="flex-row items-end justify-between pt-2">
            <P className={LABEL} accessibilityRole="header">
              Exercises
            </P>
            {items.length >= 2 && (
              <RealButton
                variant={selecting ? "primary" : "neutral"}
                size="pillSm"
                icon={selecting ? "close" : "select"}
                title={selecting ? "Cancel" : "Select"}
                onPress={() => (selecting ? endSelect() : setSelecting(true))}
              />
            )}
          </View>
          {items.length === 0 && (
            <P className="text-[15px] text-[#a1a1a6]">No exercises yet. Add the first one below.</P>
          )}
          {items.map((item, i) => {
            const open = openId === item.id;
            return (
              <View key={item.id} className="gap-2">
                <TemplateItemCard
                  item={cardItems[i]}
                  exercise={timedExercise(byId.get(item.exerciseId), item.timed)}
                  selected={selected.includes(item.id)}
                  selecting={selecting}
                  open={open && !selecting}
                  onToggleOpen={() => setOpenId(open ? null : item.id)}
                  onToggleSelect={() =>
                    setSelected(s =>
                      s.includes(item.id) ? s.filter(x => x !== item.id) : [...s, item.id]
                    )
                  }
                  onChange={changes => {
                    const patch = planningFieldsOnly(changes);
                    if (!Object.keys(patch).length) return;
                    updateGroupItem(item.id, patch);
                    reload();
                  }}
                  onMove={dir => move(i, dir)}
                  onRemove={() => remove(item.id)}
                  onCopy={() => {}}
                  canMoveUp={i > 0}
                  canMoveDown={i < items.length - 1}
                  bands={[]}
                  bandNames={NO_BANDS}
                  onAddBands={() => {}}
                  planningOnly
                  onInfo={() => {
                    const e = byId.get(item.exerciseId);
                    if (e) setInfoFor(e);
                  }}
                />
                {/* The card leaves Remove out for group rows; on the group's own page it goes here */}
                {open && !selecting && (
                  <View className="flex-row">
                    <RealButton
                      variant="danger"
                      size="pillSm"
                      icon="trash"
                      title="Remove from group"
                      onPress={() => remove(item.id)}
                    />
                  </View>
                )}
              </View>
            );
          })}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add exercise"
            onPress={() => setPicking(true)}
            className="items-center rounded-2xl py-3 active:opacity-70"
            style={{
              borderWidth: 2,
              borderStyle: "dashed",
              borderColor: "rgba(191,90,242,0.45)",
              backgroundColor: "rgba(191,90,242,0.07)",
            }}
          >
            <P className="text-[15px]" fontFamily="Rubik-Medium" style={{ color: PURPLE }}>
              ＋ Add exercise
            </P>
          </Pressable>

          <P className={`${LABEL} pt-4`} accessibilityRole="header">
            {routines.length ? `In ${routinesText(routines.length)}` : "Routines"}
          </P>
          {routines.length === 0 && (
            <P className="text-[15px] text-[#a1a1a6]">Not in a routine yet.</P>
          )}
          {routines.length > 0 && (
            <View className="rounded-[18px] bg-[#2c2c2b] overflow-hidden">
              {routines.map((r, i) => (
                <View
                  key={r.id}
                  className="flex-row items-center gap-3 pl-4 pr-2 min-h-[52px]"
                  style={i > 0 ? { borderTopWidth: 1, borderTopColor: "#3a3a39" } : undefined}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${r.title}`}
                    onPress={() => router.push(`/presets/${r.id}`)}
                    className="flex-row items-center flex-1 gap-3 py-3 active:opacity-70"
                  >
                    <View className="rounded-full size-3" style={{ backgroundColor: r.color }} />
                    <P className="flex-1 text-[16px]" numberOfLines={1}>
                      {r.title}
                    </P>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove from ${r.title}`}
                    onPress={() => {
                      removeGroupFromRoutine(group.id, r.id);
                      reload();
                    }}
                    hitSlop={6}
                    className="px-2 py-2 active:opacity-60"
                  >
                    <P className="text-[15px] text-[#a1a1a6]">Remove</P>
                  </Pressable>
                </View>
              ))}
            </View>
          )}
          <View className="pt-2">
            <RealButton
              color={PURPLE}
              icon="add"
              title="Add to routines"
              // An empty group has nothing to add
              disabled={!items.length}
              onPress={openAddTo}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      {selecting && (
        <View className="flex-row gap-2 px-5 pt-2 pb-3">
          <RealButton variant="neutral" icon="close" title="Cancel" onPress={endSelect} />
          <RealButton
            className="flex-1"
            icon="edit"
            title={selected.length ? `Edit ${exercisesText(selected.length)}` : "Edit"}
            disabled={selected.length === 0}
            onPress={() => {
              setBulkOpens(n => n + 1);
              setBulkEditing(true);
            }}
          />
        </View>
      )}
      <BulkEditSheet
        visible={bulkEditing}
        openCount={bulkOpens}
        items={selectedCards}
        kindOf={kindOf}
        nameOf={i => byId.get(i.exerciseId)?.name ?? "Exercise"}
        kgMaxOf={() => 0}
        noKg
        onClose={() => setBulkEditing(false)}
        onApply={applyBulk}
      />

      <Sheet
        visible={picking}
        front={toastView}
        onClose={closePicker}
        // Back on the form steps through its pages, then returns to the picker
        stepBack={() =>
          creatingName !== null
            ? (formBack.current?.() ?? false) || (setCreatingName(null), true)
            : (pickerBack.current?.() ?? false)
        }
        tall
        // The picker and the form each scroll themselves
        fill
      >
        {creatingName !== null ? (
          <ExerciseForm
            initialName={creatingName}
            backRef={formBack}
            onCancel={() => setCreatingName(null)}
            onSave={async (input, image) => {
              const created = await createExercise(input, image);
              setCreatingName(null);
              await reloadExercises();
              add(created);
              setToast({
                id: toastId.current++,
                title: `${created.name} created`,
                detail: `Added to ${group.name}`,
              });
            }}
          />
        ) : (
          <ExercisePicker
            backRef={pickerBack}
            exercises={exercises}
            addedIds={items.map(i => i.exerciseId)}
            allowRepeat
            onToggle={(e, adding) => (adding ? add(e) : removeLatest(e))}
            onCreate={setCreatingName}
            warmupOnly={group.section === "warmup"}
          />
        )}
      </Sheet>

      <Sheet visible={addingTo !== null} onClose={() => setAddingTo(null)}>
        {addingTo && (
          <AddToRoutinesSheet
            group={group}
            routines={addingTo}
            has={new Set(routines.map(r => r.id))}
            onDone={added => {
              setAddingTo(null);
              reload();
              setToast({
                id: toastId.current++,
                title: `Added to ${routinesText(added.length)}`,
                detail: group.name,
              });
            }}
          />
        )}
      </Sheet>

      <Sheet visible={renaming} onClose={() => setRenaming(false)}>
        {renaming && (
          <NameSheet
            title="Rename group"
            subtitle={`In ${routinesText(routines.length)}`}
            initial={group.name}
            button="Save"
            onSave={name => {
              renameGroup(group.id, name);
              setRenaming(false);
              reload();
            }}
          />
        )}
      </Sheet>

      {askRemove && (
        <AskSheet
          title={`Remove ${byId.get(items.find(i => i.id === askRemove)?.exerciseId ?? "")?.name ?? "exercise"}?`}
          body={
            removeFromGroupText(
              group.name,
              routines.map(r => r.title)
            ) ?? ""
          }
          onCancel={() => setAskRemove(null)}
        >
          <RealButton
            variant="danger"
            icon="trash"
            title="Remove"
            onPress={() => {
              setAskRemove(null);
              removeNow(askRemove);
            }}
          />
        </AskSheet>
      )}

      {askDelete && (
        <AskSheet
          title={`Delete ${group.name}?`}
          body="Its exercises stay in each routine as plain rows."
          onCancel={() => setAskDelete(false)}
        >
          <RealButton
            variant="danger"
            icon="trash"
            title="Delete group"
            onPress={() => {
              setAskDelete(false);
              left.current = true;
              deleteGroup(group.id);
              router.back();
            }}
          />
        </AskSheet>
      )}

      <PopoverMenu
        visible={sectionMenu}
        onClose={() => setSectionMenu(false)}
        items={SECTIONS.map(section => ({
          key: section,
          label: SECTION_LABEL[section],
          icon: section === group.section ? "check" : "circle",
          // Each routine's copy moves to the end of the new section
          onPress: () => {
            if (section === group.section) return;
            setGroupSection(group.id, section);
            reload();
          },
        }))}
      />
      <PopoverMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        items={[
          {
            key: "rename",
            label: "Rename",
            icon: "edit",
            tint: MENU_TINT.blue,
            onPress: () => setRenaming(true),
          },
          {
            key: "delete",
            label: "Delete group",
            icon: "trash",
            tint: MENU_TINT.red,
            destructive: true,
            onPress: () => setAskDelete(true),
          },
        ]}
      />

      {infoFor && (
        <ExerciseSheet
          exercise={infoFor}
          all={exercises}
          entry="group"
          top={<RestBanner color={PURPLE} />}
          onClose={() => setInfoFor(null)}
        />
      )}
      {!picking && toastView}
    </SafeAreaView>
  );
}
