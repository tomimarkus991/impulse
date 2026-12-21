# Training Tab Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Presets tab into a Training tab with a Presets / Exercises / Groups switch, remove the separate Exercises screen, and let a workout create an exercise in its own sheet.

**Architecture:** The tab route stays `app/(tabs)/presets.tsx`; it gains a header, `SlidingTabs` and New routing. The Exercises and Groups parts move out of `app/exercises.tsx` into two components under `src/components/training/`, each exposing its New action through a ref (the same pattern as the picker's `backRef`). The screen loads exercises on focus and hands them to both parts.

**Tech Stack:** Expo / React Native, expo-router (typed routes), NativeWind, drizzle with expo-sqlite, jest.

**Spec:** `docs/superpowers/specs/2026-12-21-training-tab-design.md`

**Working directory for all commands:** `mobile/`

**Process notes (the user's preferences):** no per-task reviews, one review after all tasks. Commit only at the end, through the `commit` skill, once the user OKs it. There are no component render tests in this repo; the checks are `npx tsc --noEmit`, `npx jest`, and the phone.

---

## File structure

| File | Change | Responsibility |
| --- | --- | --- |
| `src/components/exercises/ExercisePicker.tsx` | Modify ~505-513 | Back listener only while the screen is focused |
| `src/components/training/ExerciseLibrary.tsx` | Create | Exercises part: picker, edit sheet, remove question |
| `src/components/training/GroupsPart.tsx` | Create | Groups part: list, name sheet, reload on focus |
| `app/(tabs)/presets.tsx` | Modify | Title "Training", switch, New routing, exercises on focus |
| `src/components/ui/ChalkTabBar.tsx` | Modify :20 | Label "Training" |
| `app/workout/[id].tsx` | Modify | `addPicked`, create form in the add and swap sheets |
| `app/exercises.tsx` | Delete | |
| `app/_layout.tsx` | Modify :214 | Drop the `exercises` Stack.Screen |
| `app/settings.tsx` | Modify ~283-289 | Drop the Exercises row and its Divider |
| `docs/superpowers/specs/2026-12-02-workout-logging-design.md` | Modify :162 | "Training → Exercises" |

---

### Task 1: Picker back listener only while focused

The tab stays mounted, so a picker panel left open there would catch Android back on a routine or group page.

**Files:**
- Modify: `src/components/exercises/ExercisePicker.tsx` (the `useEffect` at ~505-513, imports)

- [ ] **Step 1: Import `useIsFocused`** (the repo already uses it from `expo-router`, see `src/components/badges/effects/useCardMotion.ts:1`)

```ts
import { useIsFocused } from "expo-router";
```

- [ ] **Step 2: Gate the listener on focus**

Replace the effect with:

```ts
  // Only while its screen is in front: a tab stays mounted under a pushed page, and its picker
  // mustn't swallow that page's back
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    if (backRef) backRef.current = closePanel;
    const sub = BackHandler.addEventListener("hardwareBackPress", closePanel);
    return () => {
      sub.remove();
      // Unmounted (the Groups tab): a closed panel can't swallow the screen's back
      if (backRef?.current === closePanel) backRef.current = null;
    };
  }, [backRef, closePanel, focused]);
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit` — Expected: no output.

---

### Task 2: ExerciseLibrary component

**Files:**
- Create: `src/components/training/ExerciseLibrary.tsx`

- [ ] **Step 1: Write the component** (moved from `app/exercises.tsx`: `save`, `remove`, the edit `Sheet`, the `AskSheet`)

```tsx
import React, { MutableRefObject, useEffect, useState } from "react";
import { View } from "react-native";
import { createExercise, ExerciseInput, removeExercise, updateExercise } from "../../db/exercises";
import { isPersonal } from "../../db/seed/library";
import type { SelectExercise } from "../../db/types";
import { ExerciseForm } from "../exercises/ExerciseForm";
import { ExercisePicker } from "../exercises/ExercisePicker";
import { AskSheet } from "../ui/AskSheet";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

/** The screen's bg-background, so the picker's panels blend into it */
const SCREEN_COLOR = "#151514";

/**
 * The Training tab's Exercises part: the library to browse, and the sheet that creates or edits an
 * exercise. The screen's New button opens the create form through `newRef`.
 */
export const ExerciseLibrary = ({
  exercises,
  reload,
  newRef,
}: {
  exercises: SelectExercise[];
  reload: () => Promise<void> | void;
  newRef: MutableRefObject<(() => void) | null>;
}) => {
  const [editing, setEditing] = useState<SelectExercise | { newName: string } | null>(null);
  const [askRemove, setAskRemove] = useState<SelectExercise | null>(null);
  const isNew = editing !== null && "newName" in editing;

  useEffect(() => {
    newRef.current = () => setEditing({ newName: "" });
    return () => {
      newRef.current = null;
    };
  }, [newRef]);

  const save = async (input: ExerciseInput) => {
    if (!editing) return;
    // Narrow in the condition itself; a separate boolean doesn't narrow `editing`
    if ("newName" in editing) await createExercise(input);
    else await updateExercise(editing.id, { ...input, archived: false });
    setEditing(null);
    reload();
  };

  const remove = async (exercise: SelectExercise) => {
    setAskRemove(null);
    await removeExercise(exercise.id);
    setEditing(null);
    reload();
  };

  return (
    <View className="flex-1">
      <ExercisePicker
        exercises={exercises}
        background={SCREEN_COLOR}
        // Tapping a card shows its details. Users edit their own exercises; the library's owner
        // edits the library from a development build
        onEdit={setEditing}
        canEdit={e => __DEV__ || isPersonal(e.id)}
        onCreate={name => setEditing({ newName: name })}
      />
      <Sheet visible={editing !== null} onClose={() => setEditing(null)} tall>
        {editing !== null && (
          <ExerciseForm
            initial={isNew ? undefined : (editing as SelectExercise)}
            initialName={isNew ? (editing as { newName: string }).newName : ""}
            onSave={save}
            onCancel={() => setEditing(null)}
            onRemove={isNew ? undefined : () => setAskRemove(editing as SelectExercise)}
            onPhotoChanged={reload}
          />
        )}
      </Sheet>
      {askRemove && (
        <AskSheet
          title={`Remove ${askRemove.name}?`}
          body="If it has history it is archived instead, and old workouts keep it."
          onCancel={() => setAskRemove(null)}
        >
          <RealButton
            variant="danger"
            icon="trash"
            title="Remove"
            onPress={() => remove(askRemove)}
          />
        </AskSheet>
      )}
    </View>
  );
};
```

Before writing, diff the `AskSheet` children against `app/exercises.tsx:133-146` and copy any extra prop (for example a Cancel button) exactly.

- [ ] **Step 2: Typecheck** — `npx tsc --noEmit`, expected no output.

---

### Task 3: GroupsPart component

**Files:**
- Create: `src/components/training/GroupsPart.tsx`

- [ ] **Step 1: Write the component** (moved from `app/exercises.tsx`: `loadGroups` on focus, `newGroup`, the name `Sheet`)

```tsx
import { router, useFocusEffect } from "expo-router";
import React, { MutableRefObject, useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { createGroup, type GroupSummary, loadGroups } from "../../db/exerciseGroups";
import { GroupList } from "../groups/GroupList";
import { NameSheet } from "../groups/NameSheet";
import { Sheet } from "../ui/Sheet";

/** The Training tab's Groups part. The screen's New button opens the name sheet through `newRef`. */
export const GroupsPart = ({
  names,
  newRef,
}: {
  names: Map<string, string>;
  newRef: MutableRefObject<(() => void) | null>;
}) => {
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [naming, setNaming] = useState(false);

  // On focus: a group's page may have renamed, changed or deleted it
  useFocusEffect(useCallback(() => setGroups(loadGroups()), []));

  useEffect(() => {
    newRef.current = () => setNaming(true);
    return () => {
      newRef.current = null;
    };
  }, [newRef]);

  const newGroup = (name: string) => {
    const id = createGroup(name);
    setNaming(false);
    router.push(`/groups/${id}`);
  };

  return (
    <View className="flex-1">
      <GroupList groups={groups} names={names} onPress={id => router.push(`/groups/${id}`)} />
      <Sheet visible={naming} onClose={() => setNaming(false)}>
        {naming && (
          <NameSheet
            title="New group"
            subtitle="Accessory · you can change the section on its page"
            initial=""
            button="Make group"
            onSave={newGroup}
          />
        )}
      </Sheet>
    </View>
  );
};
```

Check `GroupList`'s `names` prop type (`src/components/groups/GroupList.tsx:65-75`) and match it.

- [ ] **Step 2: Typecheck** — `npx tsc --noEmit`, expected no output.

---

### Task 4: The Training screen

**Files:**
- Modify: `app/(tabs)/presets.tsx` (`PresetsScreen`, imports)
- Modify: `src/components/ui/ChalkTabBar.tsx:20`

- [ ] **Step 1: Rename the tab** — in `ChalkTabBar.tsx:20`:

```ts
  presets: { label: "Training", icon: "barbell" },
```

- [ ] **Step 2: Add imports and the part type** to `presets.tsx`

```ts
import React, { useCallback, useMemo, useRef, useState } from "react";
import { ExerciseLibrary } from "../../src/components/training/ExerciseLibrary";
import { GroupsPart } from "../../src/components/training/GroupsPart";
import { SlidingTabs } from "../../src/components/ui/SlidingTabs";
import { loadExercises } from "../../src/db/exercises";
import type { SelectExercise } from "../../src/db/types";

type Part = "presets" | "exercises" | "groups";
const PARTS: { value: Part; label: string }[] = [
  { value: "presets", label: "Presets" },
  { value: "exercises", label: "Exercises" },
  { value: "groups", label: "Groups" },
];
const NEW_LABEL: Record<Part, string> = {
  presets: "New preset",
  exercises: "New exercise",
  groups: "New group",
};
```

(Merge with the existing `SelectPreset` import from `../../src/db/types`.)

- [ ] **Step 3: State, exercises on focus, New routing** — inside `PresetsScreen`, after the existing state:

```ts
  const [part, setPart] = useState<Part>("presets");
  const [exercises, setExercises] = useState<SelectExercise[]>([]);
  const reloadExercises = useCallback(async () => setExercises(await loadExercises()), []);
  // Routine pages, group pages and workouts create exercises too
  useFocusEffect(
    useCallback(() => {
      reloadExercises();
    }, [reloadExercises])
  );
  const names = useMemo(() => new Map(exercises.map(e => [e.id, e.name])), [exercises]);
  const newExercise = useRef<(() => void) | null>(null);
  const newGroup = useRef<(() => void) | null>(null);
  const onNew = () => {
    if (part === "presets") setIsCreating(true);
    else if (part === "exercises") newExercise.current?.();
    else newGroup.current?.();
  };
```

- [ ] **Step 4: Render** — replace the header block and wrap the list:

```tsx
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <View className="flex-row items-center justify-between px-5 pt-4 pb-2">
        <P className="text-2xl" fontFamily="Rubik-SemiBold">
          Training
        </P>
        {!(part === "presets" && isCreating) && (
          <RealButton
            size="pill"
            icon="add"
            title="New"
            accessibilityLabel={NEW_LABEL[part]}
            onPress={onNew}
          />
        )}
      </View>
      <View className="px-5 pt-1 pb-2">
        <SlidingTabs options={PARTS} value={part} onChange={setPart} />
      </View>

      {part === "presets" && (
        <ScrollView className="flex-1 px-5" keyboardShouldPersistTaps="handled">
          {/* …the existing ScrollView children, unchanged… */}
        </ScrollView>
      )}
      {part === "exercises" && (
        <View className="flex-1 px-5 pt-1">
          <ExerciseLibrary exercises={exercises} reload={reloadExercises} newRef={newExercise} />
        </View>
      )}
      {part === "groups" && (
        <View className="flex-1 px-5 pt-1">
          <GroupsPart names={names} newRef={newGroup} />
        </View>
      )}
    </SafeAreaView>
```

Rendering only the chosen part means the picker unmounts when you switch away, so its panels and back listener go with it. The tab still remembers `part` because the tab screen itself stays mounted.

- [ ] **Step 5: Typecheck** — `npx tsc --noEmit`, expected no output.

---

### Task 5: Create an exercise inside the workout

**Files:**
- Modify: `app/workout/[id].tsx` (imports; the add picker `Sheet` ~3075-3156; the swap picker `Sheet` ~3158-3184; the focus effect comment ~586)

- [ ] **Step 1: Imports**

```ts
import { ExerciseForm } from "../../src/components/exercises/ExerciseForm";
import { createExercise, loadExercises } from "../../src/db/exercises";
```

(Merge with the existing `loadExercises` import; check the relative path against the file's other imports.)

- [ ] **Step 2: State and `addPicked`** — next to `addedNames` (~506):

```ts
  // The create form in the add or swap sheet: the typed search text is its starting name
  const [creatingName, setCreatingName] = useState<string | null>(null);
  const [swapCreatingName, setSwapCreatingName] = useState<string | null>(null);
```

and, where `detail`, `setsEach` and `reload` are in scope (just above the JSX return):

```ts
  /** A picked (or just created) exercise goes to the end of Main, with "Sets for each" sets */
  const addPicked = async (
    e: Pick<SelectExercise, "id" | "kind" | "name">,
    preset?: Parameters<typeof addSessionExercise>[4]
  ) => {
    await addSessionExercise(
      workout.id,
      { id: e.id, kind: e.kind as ExerciseKind },
      Math.max(-1, ...detail.exercises.filter(x => x.section === "main").map(x => x.position)) + 1,
      setsEach,
      preset
    );
    reload();
    addedNames.current.push(e.name);
  };
```

Then use it: `addWith.onAdd: (e, preset) => addPicked(e, preset)` and in `onToggle`: `if (adding) { await addPicked(e); return; }`.

- [ ] **Step 3: The add sheet** — `onClose` also clears the name, `fill` only for the picker, and the form in place of the picker:

```tsx
      <Sheet
        visible={picking}
        onClose={() => {
          setCreatingName(null);
          closePicker();
        }}
        // Back on the form returns to the picker instead of closing the sheet
        stepBack={() =>
          creatingName !== null
            ? (setCreatingName(null), true)
            : (pickerBack.current?.() ?? false)
        }
        tall
        // The picker list scrolls itself; the create form needs the sheet's scroll
        fill={creatingName === null}
        front={toastAt()}
      >
        {creatingName !== null ? (
          <ExerciseForm
            initialName={creatingName}
            onCancel={() => setCreatingName(null)}
            onSave={async input => {
              const created = await createExercise(input);
              setCreatingName(null);
              setExercises(await loadExercises());
              // Joins addedNames: the toast when the picker closes names it with the rest
              await addPicked(created);
            }}
          />
        ) : (
          <ExercisePicker
            {/* …unchanged props… */}
            onCreate={setCreatingName}
          />
        )}
      </Sheet>
```

- [ ] **Step 4: The swap sheet**

```tsx
      <Sheet
        visible={!!swapping && !swapping.picked}
        onClose={() => {
          setSwapCreatingName(null);
          setSwapping(null);
        }}
        stepBack={() =>
          swapCreatingName !== null
            ? (setSwapCreatingName(null), true)
            : (pickerBack.current?.() ?? false)
        }
        tall
        fill={swapCreatingName === null}
      >
        {swapping &&
          (swapCreatingName !== null ? (
            <ExerciseForm
              initialName={swapCreatingName}
              onCancel={() => setSwapCreatingName(null)}
              onSave={async input => {
                const created = await createExercise(input);
                setSwapCreatingName(null);
                setExercises(await loadExercises());
                // As a pick: the sheet that asks how many sets to swap opens next
                setSwapping(s => s && { ...s, picked: created });
              }}
            />
          ) : (
            <ExercisePicker
              {/* …unchanged props… */}
              onCreate={setSwapCreatingName}
            />
          ))}
      </Sheet>
```

- [ ] **Step 5: Comment on the focus effect** (~586) — it no longer serves a trip to the library:

```ts
  // On focus: bands or exercises may have changed on another screen
```

- [ ] **Step 6: Typecheck** — `npx tsc --noEmit`, expected no output. If `created`'s type doesn't fit `picked`, check `swapping`'s type and `createExercise`'s return type.

---

### Task 6: Remove the Exercises screen

**Files:**
- Delete: `app/exercises.tsx`
- Modify: `app/_layout.tsx:214`, `app/settings.tsx` (~283-289), `docs/superpowers/specs/2026-12-02-workout-logging-design.md:162`

- [ ] **Step 1:** `git rm app/exercises.tsx`
- [ ] **Step 2:** Delete `<Stack.Screen name="exercises" options={{ headerShown: false }} />` in `app/_layout.tsx`.
- [ ] **Step 3:** In `app/settings.tsx`'s Training section, delete the Exercises `Row` and the `<Divider />` after it, so Equipment is first.
- [ ] **Step 4:** `grep -rn '"/exercises"' app src` — Expected: no matches.
- [ ] **Step 5:** In the workout logging spec, change "Settings → Exercises" to "Training → Exercises".
- [ ] **Step 6:** Regenerate route types and typecheck: start Metro once (`npx expo start --dev-client`, it rewrites `.expo/types/router.d.ts`), then `npx tsc --noEmit`. Expected: no output.

---

### Task 7: Verify

- [ ] **Step 1:** `npx prettier --write` on every changed file.
- [ ] **Step 2:** `npx tsc --noEmit` — no output.
- [ ] **Step 3:** `npx jest` — all suites pass.
- [ ] **Step 4: Phone** (dev app `com.tomimarkus991.impulse.dev`, Metro on 8081, `adb reverse tcp:8081 tcp:8081`; never tap the floating workout bubble):
  - The tab reads Training; the switch moves between Presets, Exercises and Groups and keeps the part after visiting another tab.
  - New on each part: the preset form, the create exercise form, the group name sheet (then the group page).
  - Exercises: open a filter panel, press Android back: the panel closes and the tab stays.
  - Presets: open a routine page, press back: back on the tab.
  - Task 1's fix: Exercises part, open a filter panel, open Settings with the floating gear (a pushed
    page over the still-mounted tab), press back: Settings closes, not the hidden panel.
  - Workout create form: Android back returns to the picker instead of closing the sheet.
  - Create an exercise on a routine page: it shows in the Exercises part.
  - Rename a group on its page: the Groups part shows the new name.
  - Settings: no Exercises row.
  - Workout: add picker → type an unknown name → create → it's added at the end of Main; closing the picker shows the added toast with its name. Swap picker → create → the how-many-sets sheet opens. Discard the test workout after.
- [ ] **Step 5:** One review of the whole change, then ask the user before committing (the `commit` skill).
