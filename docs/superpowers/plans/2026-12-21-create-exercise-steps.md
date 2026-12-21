# Create Exercise in Three Steps Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the create exercise form into three steps with a pinned bar (tabs when editing), and let a photo be added while creating.

**Architecture:** The page rules (which page comes next, whether Next is allowed, which tab has changes) go in a pure module with tests. `ExerciseForm` keeps all its state and renders only the current page inside its own `SheetScrollView`, with the button bar under it. Every caller shows the form with the sheet's `fill` and asks the form's `backRef` first on back. A photo picked while creating is copied to the images folder at once and its name is passed to `createExercise` on save; an unsaved copy is deleted when the form unmounts.

**Tech Stack:** Expo / React Native, NativeWind, drizzle with expo-sqlite, jest (plain, no component test library).

**Spec:** `docs/superpowers/specs/2026-12-21-create-exercise-steps-design.md`

All commands run from `mobile/`. Don't commit: the user commits at the end.

---

## File map

- Create `mobile/src/workout/exerciseFormSteps.ts`: page order, titles, `canGoOn`, `pageBefore`, `pageAfter`, `changedPages`.
- Create `mobile/src/workout/__tests__/exerciseFormSteps.test.ts`.
- Modify `mobile/src/db/exerciseImages.ts`: add `pickImageFile`, `deleteImageFile`; `pickExerciseImage` uses `pickImageFile`.
- Modify `mobile/src/db/exercises.ts`: `createExercise(input, image?)`.
- Create `mobile/src/db/__tests__/createExerciseDb.test.ts`.
- Modify `mobile/src/components/ui/SlidingTabs.tsx`: optional `dot` colour per option.
- Modify `mobile/src/components/exercises/ExerciseForm.tsx`: pages, tabs, pinned bar, photo on create, `backRef`, `onSave(input, image)`.
- Modify callers: `mobile/src/components/training/ExerciseLibrary.tsx`, `mobile/app/presets/[id].tsx`, `mobile/app/groups/[id].tsx`, `mobile/app/workout/[id].tsx` (add and swap sheets), `mobile/src/components/progress/LogResultSheet.tsx`, `mobile/src/components/achievements/GoalSheet.tsx`.

---

### Task 1: Page rules module

**Files:**
- Create: `mobile/src/workout/exerciseFormSteps.ts`
- Test: `mobile/src/workout/__tests__/exerciseFormSteps.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { canGoOn, changedPages, pageAfter, pageBefore, PAGES } from "../exerciseFormSteps";

const none = {
  name: false,
  kind: false,
  perSide: false,
  loadStyle: false,
  pattern: false,
  areas: false,
  muscles: false,
  equipment: false,
  level: false,
};

describe("exercise form pages", () => {
  it("goes name, logging, muscles", () => {
    expect(PAGES).toEqual(["name", "logging", "muscles"]);
    expect(pageAfter("name")).toBe("logging");
    expect(pageAfter("logging")).toBe("muscles");
    expect(pageAfter("muscles")).toBeNull();
    expect(pageBefore("muscles")).toBe("logging");
    expect(pageBefore("logging")).toBe("name");
    expect(pageBefore("name")).toBeNull();
  });

  it("needs a name and a pattern to leave page 1", () => {
    expect(canGoOn("name", { name: "", pattern: "vertical_push" })).toBe(false);
    expect(canGoOn("name", { name: "   ", pattern: "vertical_push" })).toBe(false);
    expect(canGoOn("name", { name: "Ring dip", pattern: null })).toBe(false);
    expect(canGoOn("name", { name: "Ring dip", pattern: "vertical_push" })).toBe(true);
    // The later pages always have values
    expect(canGoOn("logging", { name: "", pattern: null })).toBe(true);
    expect(canGoOn("muscles", { name: "", pattern: null })).toBe(true);
  });

  it("marks the tab whose page has a change", () => {
    expect(changedPages(none)).toEqual({ name: false, logging: false, muscles: false });
    expect(changedPages({ ...none, pattern: true })).toEqual({
      name: true,
      logging: false,
      muscles: false,
    });
    expect(changedPages({ ...none, perSide: true }).logging).toBe(true);
    expect(changedPages({ ...none, loadStyle: true }).logging).toBe(true);
    expect(changedPages({ ...none, kind: true }).logging).toBe(true);
    expect(changedPages({ ...none, name: true }).name).toBe(true);
    for (const k of ["areas", "muscles", "equipment", "level"] as const)
      expect(changedPages({ ...none, [k]: true }).muscles).toBe(true);
  });
});
```



- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/workout/__tests__/exerciseFormSteps.test.ts`
Expected: FAIL, cannot find module `../exerciseFormSteps`.

- [ ] **Step 3: Write the module**

```ts
import type { Pattern } from "../db/types";

/** The create form's three pages, which are the edit form's three tabs */
export type FormPage = "name" | "logging" | "muscles";

export const PAGES: FormPage[] = ["name", "logging", "muscles"];

/** The heading while creating; page 1 shows "New exercise" instead */
export const PAGE_TITLE: Record<FormPage, string> = {
  name: "Name it",
  logging: "How you log it",
  muscles: "Muscles & more",
};

/** The edit form's tab labels */
export const TAB_LABEL: Record<FormPage, string> = {
  name: "Name",
  logging: "Logging",
  muscles: "Muscles",
};

export const pageBefore = (page: FormPage): FormPage | null =>
  PAGES[PAGES.indexOf(page) - 1] ?? null;

export const pageAfter = (page: FormPage): FormPage | null =>
  PAGES[PAGES.indexOf(page) + 1] ?? null;

/** Page 1 holds the two things an exercise can't be saved without: a name and a pattern */
export const canGoOn = (
  page: FormPage,
  { name, pattern }: { name: string; pattern: Pattern | null }
) => page !== "name" || (!!name.trim() && !!pattern);

export type ChangedFields = {
  name: boolean;
  kind: boolean;
  perSide: boolean;
  loadStyle: boolean;
  pattern: boolean;
  areas: boolean;
  muscles: boolean;
  equipment: boolean;
  level: boolean;
};

/** Which edit tabs get the changed dot */
export const changedPages = (c: ChangedFields): Record<FormPage, boolean> => ({
  name: c.name || c.pattern,
  logging: c.kind || c.perSide || c.loadStyle,
  muscles: c.muscles || c.equipment || c.level || c.areas,
});
```

- [ ] **Step 4: Run it to see it pass**

Run: `npx jest src/workout/__tests__/exerciseFormSteps.test.ts`
Expected: PASS.

---

### Task 2: Photo file helpers and `createExercise(input, image?)`

**Files:**
- Modify: `mobile/src/db/exerciseImages.ts:30-60`
- Modify: `mobile/src/db/exercises.ts:48-60`
- Test: `mobile/src/db/__tests__/createExerciseDb.test.ts`

- [ ] **Step 1: Write the failing db test**

```ts
import { describe, expect, it, jest } from "@jest/globals";
import { eq } from "drizzle-orm";
import { db } from "../../../app/_layout";
import { createExercise, type ExerciseInput } from "../exercises";
import { exercisesTable } from "../schema";

// The app's database, swapped for an in-memory one with every migration run
jest.mock("../../../app/_layout", () => ({ db: require("../testing/memoryDb").memoryDb() }));
jest.mock("../../sync/upload", () => ({ markDataChanged: () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

const input: ExerciseInput = {
  name: "Ring dip",
  kind: "reps",
  perSide: false,
  loadStyle: "bodyweight",
  pattern: "vertical_push",
  areas: [],
  muscles: { primary: [], secondary: [] },
  gluteParts: [],
  equipment: null,
  level: null,
};

const stored = (id: string) =>
  db.select().from(exercisesTable).where(eq(exercisesTable.id, id)).get();

describe("createExercise", () => {
  it("stores the photo picked while creating", async () => {
    const row = await createExercise(input, "new-123.jpg");
    expect(row.image).toBe("new-123.jpg");
    expect(stored(row.id)?.image).toBe("new-123.jpg");
  });

  it("has no photo without one", async () => {
    const row = await createExercise(input);
    expect(stored(row.id)?.image).toBeNull();
  });
});
```



- [ ] **Step 2: Run it to see it fail**

Run: `npx jest src/db/__tests__/createExerciseDb.test.ts`
Expected: FAIL. `createExercise` ignores the second argument, so `image` is null. (tsc would also flag the extra argument.)

- [ ] **Step 3: Change `createExercise`**

In `mobile/src/db/exercises.ts`, replace the function:

```ts
/** `image` is a photo picked while creating, already copied into the images folder */
export const createExercise = async (input: ExerciseInput, image: string | null = null) => {
  const [row] = await db
    .insert(exercisesTable)
    .values({
      ...toColumns(input),
      id: newId(),
      name: input.name,
      kind: input.kind,
      pattern: input.pattern,
      image,
    })
    .returning();
  markDataChanged();
  return row;
};
```

`ExerciseInput` does not change, so `updateExercise` can never send `image`.

- [ ] **Step 4: Run it to see it pass**

Run: `npx jest src/db/__tests__/createExerciseDb.test.ts`
Expected: PASS.

- [ ] **Step 5: Split the photo helpers**

In `mobile/src/db/exerciseImages.ts`, replace `pickExerciseImage` with these three:

```ts
/**
 * Lets the user pick a photo and copies it into the images folder. Returns the file name, or null
 * when nothing was picked. Nothing is written to the database. The name starts with `new-`, not
 * the exercise id: nothing reads that prefix, and the file never syncs (it stays on the phone).
 */
export const pickImageFile = async () => {
  // Loaded on use: a dev build made before expo-image-picker was added has no native module,
  // and a top-level import would crash every screen that shows the picker
  const ImagePicker = await import("expo-image-picker");
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.8,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const picked = new File(asset.uri);
  const ext = photoType(asset.mimeType, asset.uri);
  if (!ext) throw new Error("Only JPG and PNG photos can be added.");
  const bytes = asset.fileSize ?? picked.size ?? 0;
  if (bytes > MAX_PHOTO_BYTES)
    throw new Error(`That photo is ${Math.round(bytes / 1e6)} MB. Photos can be up to 10 MB.`);

  const dir = imageDir();
  if (!dir.exists) dir.create({ intermediates: true });
  // A new name per pick, so cached images of the old photo don't stick around
  const name = `new-${Date.now()}.${ext}`;
  picked.copy(new File(dir, name));
  return name;
};

/** Deletes a copied photo that was never saved to an exercise */
export const deleteImageFile = (name: string | null) => deleteFile(name);

/** Lets the user pick a photo and saves it to an exercise that already exists. */
export const pickExerciseImage = async (exercise: Pick<SelectExercise, "id" | "image">) => {
  const name = await pickImageFile();
  if (!name) return null;
  await db.update(exercisesTable).set({ image: name }).where(eq(exercisesTable.id, exercise.id));
  deleteFile(exercise.image);
  markDataChanged();
  return name;
};
```

Photos picked while editing are now named `new-<ts>` instead of `<id>-<ts>`. That is harmless, so don't "fix" it.

- [ ] **Step 6: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

---

### Task 3: A changed dot on `SlidingTabs`

**Files:**
- Modify: `mobile/src/components/ui/SlidingTabs.tsx`

- [ ] **Step 1: Add the option**

- Change the option type at line 15 to
  `type Option<T extends string> = { value: T; label: string; icon?: IconName; dot?: string };`
  and extend its comment: "`dot` is a small circle in that colour after the label (the edit form's changed tabs)".
- Give `Item` a `dot?: string` prop and pass `dot={o.dot}` where `SlidingTabs` renders the items.
- In `Item`, after the `Animated.Text`, render
  `{dot && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dot }} />}`
  inside the same row (import `View` from react-native if it isn't imported yet).
- Give the tab's `accessibilityLabel` the change: `accessibilityLabel={dot ? `${label}, changed` : undefined}`.

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors. No existing caller passes `dot`, so nothing else changes.

---

### Task 4: `ExerciseForm` in pages

**Files:**
- Modify: `mobile/src/components/exercises/ExerciseForm.tsx`

Keep everything above the component as it is (`KIND_HELP`, `LOAD_HELP`, `SIDE_HELP`, `CHANGED`, `cycleMuscle`, `sameSet`, `PhotoButtons`, `Section`, `MusclePill`, `EquipmentChoice`). Keep the state, `start`, `changed`, `changes`, `setMusclesKeepingParts` and the input passed to `onSave` exactly as they are. What changes is the props, the new state below, and the JSX.

- [ ] **Step 1: Props**

```ts
  onSave: (input: ExerciseInput, image: string | null) => void | Promise<void>;
  /** Back steps through the pages first: true when it went back, false on page 1 or editing */
  backRef?: MutableRefObject<(() => boolean) | null>;
```

Import `MutableRefObject`, `useEffect`, `useRef` from react; `SheetScrollView` from `../ui/Sheet`; `deleteImageFile`, `pickImageFile` from `../../db/exerciseImages`; `Icon` from `../ui/Icon`; and `canGoOn`, `changedPages`, `FormPage`, `PAGE_TITLE`, `PAGES`, `pageAfter`, `pageBefore`, `TAB_LABEL` from `../../workout/exerciseFormSteps`.

- [ ] **Step 2: Page state, back and the photo picked while creating**

```ts
  const [page, setPage] = useState<FormPage>("name");
  // The name field is focused only when the form first opens, not when Back returns to page 1
  const focusName = useRef(!initial);
  useEffect(() => {
    focusName.current = false;
  }, []);

  useEffect(() => {
    if (!backRef) return;
    const back = () => {
      if (editing) return false;
      const prev = pageBefore(page);
      if (!prev) return false;
      setPage(prev);
      return true;
    };
    backRef.current = back;
    return () => {
      if (backRef.current === back) backRef.current = null;
    };
  }, [backRef, page, editing]);

  // A photo picked while creating: copied into the images folder, saved with the exercise
  const [newImage, setNewImage] = useState<string | null>(null);
  const pendingImage = useRef<string | null>(null);
  pendingImage.current = newImage;
  // Set just before onSave, so the unmount that follows a save keeps the photo
  const kept = useRef(false);
  useEffect(
    () => () => {
      if (!kept.current) deleteImageFile(pendingImage.current);
    },
    []
  );

  // The sheet can close while the system photo picker is still open
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    []
  );

  const pickNewImage = async () => {
    try {
      const name = await pickImageFile();
      if (!name) return;
      if (!mounted.current) return deleteImageFile(name);
      deleteImageFile(pendingImage.current);
      setNewImage(name);
    } catch (e) {
      Alert.alert("Couldn't add the photo", e instanceof Error ? e.message : String(e));
    }
  };
  const clearNewImage = () => {
    deleteImageFile(newImage);
    setNewImage(null);
  };
```

`editing` must be declared before these effects (move `const editing = !!initial;` up if needed).

- [ ] **Step 3: Save**

```ts
  const save = () => {
    if (!pattern) return;
    // The name field's keyboard would otherwise stay up over the next screen
    Keyboard.dismiss();
    kept.current = true;
    onSave(
      { /* the same object as today: name: trimmed, kind, perSide, … */ },
      editing ? null : newImage
    );
  };
```

Copy the input object from today's Save `onPress` (`ExerciseForm.tsx:532-543`) unchanged. When editing, pass `null`: the photo already saved when it was picked.

- [ ] **Step 4: The photo box for creating**

Add above the component:

```tsx
/** Page 1's photo while creating: a dashed box, or the picked photo with ✕ to remove it */
const NewPhotoBox = ({
  preview,
  onPick,
  onClear,
}: {
  preview: SelectExercise;
  onPick: () => void;
  onClear: () => void;
}) =>
  preview.image ? (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Change photo"
        onPress={onPick}
        className="overflow-hidden rounded-2xl"
      >
        <Picture exercise={preview} shape="card" />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Remove photo"
        onPress={onClear}
        hitSlop={8}
        className="absolute right-2 top-2 h-8 w-8 items-center justify-center rounded-full bg-black/60"
      >
        <Icon name="close" size={16} color="#fff" />
      </Pressable>
    </View>
  ) : (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add photo"
      onPress={onPick}
      className="h-36 items-center justify-center gap-1 rounded-2xl bg-[#2a2a29]"
      style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: "#555" }}
    >
      <Icon name="add" size={26} color="#0A84FF" />
      <P className="text-[13px] text-[#a1a1a6]">Add photo</P>
    </Pressable>
  );
```

- [ ] **Step 5: The pages**

Replace the JSX. The `preview` object stays, with `image: editing ? image : newImage`. Remove `meta` and the big preview card.

```tsx
  const canNext = canGoOn(page, { name, pattern });
  const tabs = changed ? changedPages(changed) : null;
  const step = PAGES.indexOf(page) + 1;

  const namePage = (
    <>
      {editing ? (
        <>
          <View className="overflow-hidden rounded-2xl">
            <Picture exercise={preview} shape="square" />
          </View>
          <PhotoButtons exercise={initial!} image={image} onImage={setImage} onChanged={onPhotoChanged} />
        </>
      ) : (
        <NewPhotoBox preview={preview} onPick={pickNewImage} onClear={clearNewImage} />
      )}
      <Field
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder="e.g. Ring dip"
        autoFocus={focusName.current}
      />
      {/* today's Movement pattern <Section> */}
    </>
  );
  const loggingPage = <>{/* today's How you log it, Sides and Load <Section>s, unchanged */}</>;
  const musclesPage = <>{/* today's Muscles, Equipment, Level and Stressed areas <Section>s, unchanged */}</>;

  return (
    <View className="flex-1">
      {/* The header stays put above the scroller, so the tabs are always in reach */}
      <View className="gap-3 pb-3">
          {editing ? (
            <>
              <P className="text-2xl" fontFamily="Rubik-SemiBold">
                Edit exercise
              </P>
              <SlidingTabs
                options={PAGES.map(p => ({
                  value: p,
                  label: TAB_LABEL[p],
                  dot: tabs?.[p] ? CHANGED : undefined,
                }))}
                value={page}
                onChange={setPage}
              />
            </>
          ) : (
            <View className="gap-1">
              <View className="mb-2 flex-row justify-center gap-1.5">
                {PAGES.map((p, i) => (
                  <View
                    key={p}
                    className="h-1 w-8 rounded-full"
                    style={{ backgroundColor: i < step ? "#0A84FF" : "#444" }}
                  />
                ))}
              </View>
              <P className="text-2xl" fontFamily="Rubik-SemiBold">
                {page === "name" ? "New exercise" : PAGE_TITLE[page]}
              </P>
              <P className="text-[13px] text-[#8e8e93]">
                {`Step ${step} of 3`}
                {page !== "name" && trimmed ? ` · ${trimmed}` : ""}
                {page === "muscles" ? " · optional" : ""}
              </P>
            </View>
          )}
      </View>
      <SheetScrollView
        // A new scroller per page, so a page always opens at its top
        key={page}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 16, paddingBottom: 16 }}
      >
        {page === "name" ? namePage : page === "logging" ? loggingPage : musclesPage}
      </SheetScrollView>

      <View className="flex-row gap-2.5 pt-3">
        {editing ? (
          <>
            {onRemove && (
              <RealButton variant="danger" icon="trash" accessibilityLabel="Remove exercise" onPress={onRemove} />
            )}
            <RealButton variant="neutral" title="Cancel" onPress={onCancel} className="flex-1" />
            <RealButton
              title={changes ? `Save ${changes} ${changes === 1 ? "change" : "changes"}` : "No changes"}
              className="flex-1"
              disabled={!valid || changes === 0}
              onPress={save}
            />
          </>
        ) : (
          <>
            <RealButton
              variant="neutral"
              title={page === "name" ? "Cancel" : "Back"}
              onPress={() => {
                const prev = pageBefore(page);
                if (prev) setPage(prev);
                else onCancel();
              }}
              className="flex-1"
            />
            {pageAfter(page) ? (
              <RealButton
                title="Next"
                className="flex-1"
                disabled={!canNext}
                onPress={() => {
                  Keyboard.dismiss();
                  setPage(pageAfter(page)!);
                }}
              />
            ) : (
              <RealButton title="Save" className="flex-1" disabled={!valid} onPress={save} />
            )}
          </>
        )}
      </View>
    </View>
  );
```

Move the existing `<Section>` blocks into `namePage` / `loggingPage` / `musclesPage` without changing them. Only the current page renders, and `key={page}` gives each page a fresh scroller. So a page always opens at its top, and a hidden page's scroller never holds the sheet's drag: its unmount resets the sheet's offset, `Sheet.tsx:139-146`. The header sits outside the scroller, so the tabs never scroll away, and a drag on it moves the sheet at once.

Remove the `cardLift` import if nothing else uses it, and remove `KIND_SHORT` if `meta` was its only user.

- [ ] **Step 6: Typecheck**

Run: `npx tsc --noEmit`
Expected: errors only in the callers (`onSave` now gets two arguments, which is fine for them, so likely none). Fix any in this file.

---

### Task 5: Callers

**Files:**
- Modify: `mobile/src/components/training/ExerciseLibrary.tsx:39-45, 66-76`
- Modify: `mobile/app/presets/[id].tsx:1560-1590`
- Modify: `mobile/app/groups/[id].tsx:430-455`
- Modify: `mobile/app/workout/[id].tsx` (add sheet about 3095-3125, swap sheet about 3175-3205)
- Modify: `mobile/src/components/progress/LogResultSheet.tsx:212-245`
- Modify: `mobile/src/components/achievements/GoalSheet.tsx:216-245`

Every caller does these four things:

1. Adds `const formBack = useRef<(() => boolean) | null>(null);` (import `useRef` if needed) and passes `backRef={formBack}` to `ExerciseForm`.
2. Shows the form with the sheet's `fill`: the form scrolls itself now.
   - Where `fill={creatingName === null}`, write `fill`.
   - Where `fill={picking && creatingName === null}`, write `fill={picking}`.
   - Delete the comment "The picker list scrolls itself; the create form needs the sheet's scroll". Where a comment is still useful, write "The picker and the form each scroll themselves".
3. Makes `stepBack` ask the form first.
4. Passes the photo on: `onSave={async (input, image) => { const created = await createExercise(input, image); … }}`, with the rest unchanged.

`stepBack` for each:

- [ ] **Step 1: Workout add sheet** (`app/workout/[id].tsx`)

```ts
        stepBack={() =>
          creatingName !== null
            ? (formBack.current?.() ?? false) || (setCreatingName(null), true)
            : (pickerBack.current?.() ?? false)
        }
```

- [ ] **Step 2: Workout swap sheet**: the same with `swapCreatingName` / `setSwapCreatingName`. One `formBack` ref can serve both sheets, because only one form is mounted at a time.

- [ ] **Step 3: Routine page** (`app/presets/[id].tsx`). This is new behaviour: today back on the form closes the whole sheet. It now returns to the picker, as in the workout.

```ts
        stepBack={() =>
          creatingName !== null
            ? (formBack.current?.() ?? false) || (setCreatingName(null), true)
            : (pickerBack.current?.() ?? false)
        }
```

- [ ] **Step 4: Group page** (`app/groups/[id].tsx`): the same as Step 3.

- [ ] **Step 5: `LogResultSheet`**

```ts
      stepBack={() => {
        if (!picking) return false;
        if (creatingName !== null) {
          if (!formBack.current?.()) setCreatingName(null);
          return true;
        }
        if (!pickerBack.current?.()) setPicking(false);
        return true;
      }}
```

- [ ] **Step 6: `GoalSheet`**

```ts
      stepBack={() => {
        // Back on the form steps through its pages, then returns to the picker
        if (creatingName !== null) {
          if (!formBack.current?.()) setCreatingName(null);
          return true;
        }
        if (!picking || !exercise) return false;
        if (!pickerBack.current?.()) setPicking(false);
        return true;
      }}
```

GoalSheet still returns early when the created exercise has no goal metric (`GoalSheet.tsx:239-240`). The exercise and its photo are saved but not picked; that is today's behaviour.

- [ ] **Step 7: `ExerciseLibrary`**

```ts
  const formBack = useRef<(() => boolean) | null>(null);

  const save = async (input: ExerciseInput, image: string | null) => {
    if (!editing) return;
    // Narrow in the condition itself; a separate boolean doesn't narrow `editing`
    if ("newName" in editing) await createExercise(input, image);
    else await updateExercise(editing.id, { ...input, archived: false });
    setEditing(null);
    reload();
  };
```

```tsx
      <Sheet
        visible={editing !== null}
        onClose={() => setEditing(null)}
        tall
        // The form scrolls itself and pins its buttons
        fill
        stepBack={() => formBack.current?.() ?? false}
      >
```

Pass `backRef={formBack}` to the form. The edit branch never passes `image`.

- [ ] **Step 8: Typecheck and tests**

Run: `npx tsc --noEmit && npx jest`
Expected: tsc clean, and every suite passes (2481 plus the new tests).

---

### Task 6: Phone checks (the controller does these over adb)

Metro runs with `EXPO_PUBLIC_APP_VARIANT=development npx expo start --dev-client`. The dev app is `com.tomimarkus991.impulse.dev`. Never tap the floating workout bubble.

- [ ] Training → Exercises → New:
  - Next is grey until there is a name and a pattern;
  - Next and Back move through the pages;
  - the bar stays pinned, and rises with the keyboard on page 1;
  - a chip tap while the keyboard is up selects the chip;
  - add a photo, ✕ it, add another, save: the card shows the photo.
- New, pick a photo, then Cancel. Check the images folder has no new file:
  `adb shell run-as com.tomimarkus991.impulse.dev ls files/exercise-images`, before and after.
- Workout add sheet → create: Android back on page 3 → page 2 → page 1 → the picker.
- Routine page → add → create: back ends at the picker, not a closed sheet.
- Edit an exercise from the library:
  - the tabs show;
  - changing Sides puts the dot on Logging;
  - Undo removes it;
  - Save 1 change works from the Name tab.
- Clean up the test exercises.
