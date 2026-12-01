# Workout Logging 2/3: Equipment, Exercise Library and Template Editor — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers-extended-cc:subagent-driven-development (if subagents available) or superpowers-extended-cc:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the user manage their bands, browse and edit the exercise library, and give each preset an exercise list (the workout template).

**Architecture:** Three new expo-router screens: `app/equipment.tsx`, `app/exercises.tsx` and `app/presets/[id].tsx`. A few shared UI pieces live in `src/components/ui/`. Logic that can go wrong (search and grouping, superset letters, reorder, target text) lives in pure modules under `src/workout/` with Jest tests. Screens call the data functions from plan 1 (`src/db/equipment.ts`, `exercises.ts`, `templates.ts`).

**Tech Stack:** Expo SDK 57, expo-router, NativeWind, drizzle (plan 1 functions), Jest.

**Spec:** `docs/superpowers/specs/2026-12-02-workout-logging-design.md` §2 and §3.
**Requires:** plan 1 (`2026-12-02-workout-logging-1-data.md`) merged or on the same branch.

**Deviations from the spec (deliberate):**
- **Band pictures** are drawn as a tinted loop (a `View` with a coloured border whose thickness follows `image`). The spec allows "bundled illustrations", and this needs no asset files or `react-native-svg`. The four `image` keys stay as the spec defines them, so real pictures can replace the drawing later without a data change.
- **Template reorder** uses up/down arrows within a section, the same pattern as `EditPresetsView`'s move buttons. The spec says long-press drag, which needs a drag library that supports Reanimated 4 (unverified for `react-native-draggable-flatlist`). Drag is a follow-up.
- **Start now** and the set editor's **Add your bands** prompt belong to plan 3, which owns session start and the set editor.

---

## Conventions for every task

Same as plan 1: run from `mobile/`, tests with `npx jest <path> --watchAll=false`, `npx tsc --noEmit` clean, prettier `--trailing-comma es5 --print-width 100 --arrow-parens avoid`, and commits through the `commit` skill (`type(scope): Capitalised subject…`, last body line `Changelog: …`, no Co-authored-by). Screens follow the look of `app/settings.tsx`: dark background `bg-background`, cards `rounded-[18px] bg-[#2c2c2b]`, secondary text `text-[#a1a1a6]`, `P` for all text.

## File structure

```
mobile/
  app/_layout.tsx                         # modified: register 3 screens
  app/settings.tsx                        # modified: "Training" section with 2 rows
  app/equipment.tsx                       # new
  app/exercises.tsx                       # new
  app/presets/[id].tsx                    # new: template editor
  src/components/ui/ScreenHeader.tsx      # new: back button + title (+ right slot)
  src/components/ui/Chips.tsx             # new: single/multi option chips
  src/components/ui/Field.tsx             # new: labelled TextInput
  src/components/ui/Sheet.tsx             # new: bottom-sheet Modal wrapper
  src/components/equipment/BandPicture.tsx
  src/components/equipment/EquipmentForm.tsx
  src/components/exercises/ExerciseForm.tsx
  src/components/exercises/ExercisePicker.tsx   # search + pattern filter + inline create
  src/components/templates/TemplateItemCard.tsx
  src/components/calendar/addSheet/ColorSwatches.tsx   # modified: optional palette prop
  src/components/calendar/addSheet/AllPresetsView.tsx  # modified: Exercises button per row
  src/components/calendar/addSheet/EditPresetsView.tsx # modified: Exercises button
  src/components/calendar/addSheet/AddSheet.tsx        # modified: navigate to editor
  src/workout/labels.ts                   # new, pure: display names for enums
  src/workout/exerciseSearch.ts           # new, pure (+ test)
  src/workout/templateLayout.ts           # new, pure (+ test)
  src/workout/formatTarget.ts             # new, pure (+ test)
```

---

### Task 1: Pure helpers: labels, exercise search, target text

**Files:**
- Create: `mobile/src/workout/labels.ts`, `mobile/src/workout/exerciseSearch.ts`, `mobile/src/workout/formatTarget.ts`
- Test: `mobile/src/workout/__tests__/exerciseSearch.test.ts`, `mobile/src/workout/__tests__/formatTarget.test.ts`

- [ ] **Step 1: Write the failing tests**

`exerciseSearch.test.ts`:

```ts
import { describe, expect, it } from "@jest/globals";
import type { SelectExercise } from "../../db/types";
import { groupByPattern, searchExercises } from "../exerciseSearch";

const ex = (id: string, name: string, pattern: string, archived = false): SelectExercise => ({
  id, name, pattern, archived, kind: "reps", perSide: false, loadStyle: "bodyweight", areas: "[]",
});

const all = [
  ex("1", "Pull-up", "vertical_pull"),
  ex("2", "Chin-up", "vertical_pull"),
  ex("3", "Push-up", "horizontal_push"),
  ex("4", "Old pull-up", "vertical_pull", true),
];

describe("searchExercises", () => {
  it("matches name case-insensitively and hides archived", () => {
    expect(searchExercises(all, "PULL", null).map(e => e.id)).toEqual(["1"]);
  });

  it("filters by pattern", () => {
    expect(searchExercises(all, "", "vertical_pull").map(e => e.id)).toEqual(["2", "1"]);
  });

  it("can include archived for the library screen", () => {
    expect(searchExercises(all, "pull", null, { includeArchived: true }).map(e => e.id)).toEqual([
      "4",
      "1",
    ]);
  });
});

describe("groupByPattern", () => {
  it("groups in PATTERNS order and sorts by name", () => {
    expect(groupByPattern(all.slice(0, 3)).map(g => [g.pattern, g.items.map(e => e.name)])).toEqual([
      ["vertical_pull", ["Chin-up", "Pull-up"]],
      ["horizontal_push", ["Push-up"]],
    ]);
  });
});
```

`formatTarget.test.ts`:

```ts
import { describe, expect, it } from "@jest/globals";
import { formatRest, formatTarget } from "../formatTarget";

describe("formatTarget", () => {
  it("formats a rep range with rest", () => {
    expect(formatTarget("reps", 3, 6, 8, 180)).toBe("3 × 6–8 · rest 3 min");
  });
  it("formats a single target, seconds and odd rest", () => {
    expect(formatTarget("time", 4, 20, 20, 90)).toBe("4 × 20 s · rest 1:30");
  });
  it("formats duration in minutes and no targets", () => {
    expect(formatTarget("duration", 1, 30, null, null)).toBe("1 × 30 min");
    expect(formatTarget("reps", 3, null, null, null)).toBe("3 sets");
  });
});

describe("formatRest", () => {
  it("uses minutes when whole, m:ss otherwise", () => {
    expect(formatRest(120)).toBe("2 min");
    expect(formatRest(45)).toBe("0:45");
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx jest src/workout --watchAll=false`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement**

`mobile/src/workout/labels.ts`:

```ts
import type { Area, ExerciseKind, LoadStyle, Pattern, Section } from "../db/types";

export const PATTERN_LABEL: Record<Pattern, string> = {
  vertical_pull: "Vertical pull",
  horizontal_pull: "Horizontal pull",
  vertical_push: "Vertical push",
  horizontal_push: "Horizontal push",
  straight_arm: "Straight arm",
  arms: "Arms",
  legs: "Legs",
  core: "Core",
  wrist_forearm: "Wrist & forearm",
  mobility: "Mobility",
  cardio: "Cardio",
};

export const AREA_LABEL: Record<Area, string> = {
  wrist: "Wrist",
  fingers: "Fingers",
  elbow: "Elbow",
  shoulder: "Shoulder",
  trapezius_neck: "Trapezius / neck",
  lower_back: "Lower back",
  knee: "Knee",
  ankle: "Ankle",
};

export const KIND_LABEL: Record<ExerciseKind, string> = {
  reps: "Reps",
  time: "Hold (seconds)",
  duration: "Duration (minutes)",
};

export const LOAD_STYLE_LABEL: Record<LoadStyle, string> = {
  bodyweight: "Bodyweight (+ added kg, bands)",
  external: "Weight held (kg)",
};

export const SECTIONS: Section[] = ["warmup", "main", "accessory"];
export const SECTION_LABEL: Record<Section, string> = {
  warmup: "Warm-up",
  main: "Main",
  accessory: "Accessory",
};

export const STRENGTHS = ["light", "medium", "heavy", "extra_heavy"] as const;
export const STRENGTH_LABEL: Record<(typeof STRENGTHS)[number], string> = {
  light: "Light",
  medium: "Medium",
  heavy: "Heavy",
  extra_heavy: "Extra heavy",
};

export const BAND_IMAGES = ["band-thin", "band-medium", "band-thick", "band-extra-thick"] as const;
export type BandImage = (typeof BAND_IMAGES)[number];
```

`mobile/src/workout/exerciseSearch.ts`:

```ts
import { PATTERNS, type Pattern, type SelectExercise } from "../db/types";

const byName = (a: SelectExercise, b: SelectExercise) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

export const searchExercises = (
  exercises: SelectExercise[],
  query: string,
  pattern: Pattern | null,
  { includeArchived = false } = {}
) => {
  const needle = query.trim().toLowerCase();
  return exercises
    .filter(e => includeArchived || !e.archived)
    .filter(e => !pattern || e.pattern === pattern)
    .filter(e => !needle || e.name.toLowerCase().includes(needle))
    .sort(byName);
};

export const groupByPattern = (exercises: SelectExercise[]) =>
  PATTERNS.map(pattern => ({
    pattern,
    items: exercises.filter(e => e.pattern === pattern).sort(byName),
  })).filter(g => g.items.length > 0);
```

`mobile/src/workout/formatTarget.ts`:

```ts
import type { ExerciseKind } from "../db/types";

export const formatRest = (sec: number) =>
  sec % 60 === 0 ? `${sec / 60} min` : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

const UNIT: Record<ExerciseKind, string> = { reps: "", time: " s", duration: " min" };

/** "3 × 6–8 · rest 3 min". Used on template items and exercise cards. */
export const formatTarget = (
  kind: ExerciseKind,
  sets: number,
  min: number | null,
  max: number | null,
  restSec: number | null
) => {
  const range =
    min == null && max == null
      ? null
      : min != null && max != null && min !== max
        ? `${min}–${max}`
        : `${min ?? max}`;

  const main = range ? `${sets} × ${range}${UNIT[kind]}` : `${sets} sets`;
  return restSec ? `${main} · rest ${formatRest(restSec)}` : main;
};
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx jest src/workout --watchAll=false`
Expected: PASS.

- [ ] **Step 5: Commit** (`feat(mobile): Add exercise search and target formatting`, `Changelog: Feature`).

---

### Task 2: Template layout logic (pure)

**Files:**
- Create: `mobile/src/workout/templateLayout.ts`
- Test: `mobile/src/workout/__tests__/templateLayout.test.ts`

These functions work on any item with `{ id, position, section, supersetGroup }`, so plan 3 can reuse them for `workout_exercise` rows.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "@jest/globals";
import { group, moveItem, nextGroupLetter, sortLayout, ungroup } from "../templateLayout";

type Item = { id: string; position: number; section: string; supersetGroup: string | null };
const item = (id: string, position: number, section = "main", supersetGroup: string | null = null): Item => ({
  id, position, section, supersetGroup,
});

describe("sortLayout", () => {
  it("orders by section (warm-up, main, accessory) then position", () => {
    const items = [item("c", 0, "accessory"), item("b", 1), item("a", 0), item("w", 5, "warmup")];
    expect(sortLayout(items).map(i => i.id)).toEqual(["w", "a", "b", "c"]);
  });
});

describe("nextGroupLetter", () => {
  it("returns the first unused letter", () => {
    expect(nextGroupLetter([item("a", 0, "main", "A"), item("b", 1, "main", "C")])).toBe("B");
    expect(nextGroupLetter([])).toBe("A");
  });
});

describe("group / ungroup", () => {
  it("assigns the next free letter to the selected items", () => {
    const items = [item("a", 0, "main", "A"), item("b", 1), item("c", 2)];
    expect(group(items, ["b", "c"])).toEqual([
      { id: "b", position: 1, section: "main", supersetGroup: "B" },
      { id: "c", position: 2, section: "main", supersetGroup: "B" },
    ]);
  });

  it("refuses fewer than two items", () => {
    expect(group([item("a", 0)], ["a"])).toEqual([]);
  });

  it("clears the group of every member", () => {
    const items = [item("a", 0, "main", "A"), item("b", 1, "main", "A"), item("c", 2)];
    expect(ungroup(items, "A").map(c => [c.id, c.supersetGroup])).toEqual([
      ["a", null],
      ["b", null],
    ]);
  });
});

describe("moveItem", () => {
  it("swaps positions with the neighbour in the same section", () => {
    const items = [item("a", 0), item("b", 1), item("x", 0, "accessory")];
    expect(moveItem(items, "b", -1)).toEqual([
      { id: "b", position: 0, section: "main", supersetGroup: null },
      { id: "a", position: 1, section: "main", supersetGroup: null },
    ]);
  });

  it("does nothing at the edge of a section", () => {
    expect(moveItem([item("a", 0), item("x", 0, "accessory")], "a", 1)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx jest src/workout/__tests__/templateLayout.test.ts --watchAll=false` → FAIL.

- [ ] **Step 3: Implement `mobile/src/workout/templateLayout.ts`**

```ts
import { SECTIONS } from "./labels";

export type LayoutItem = { id: string; position: number; section: string; supersetGroup: string | null };
export type LayoutChange = LayoutItem;

const sectionIndex = (section: string) => {
  const i = SECTIONS.indexOf(section as (typeof SECTIONS)[number]);
  return i === -1 ? SECTIONS.length : i;
};

export const sortLayout = <T extends LayoutItem>(items: T[]) =>
  [...items].sort((a, b) => sectionIndex(a.section) - sectionIndex(b.section) || a.position - b.position);

const pick = ({ id, position, section, supersetGroup }: LayoutItem): LayoutChange => ({
  id, position, section, supersetGroup,
});

export const nextGroupLetter = (items: LayoutItem[]) => {
  const used = new Set(items.map(i => i.supersetGroup).filter(Boolean));
  for (let code = 65; code <= 90; code++) {
    const letter = String.fromCharCode(code);
    if (!used.has(letter)) return letter;
  }
  return "Z";
};

/** Changes that put the selected items into a new superset group. Needs 2+ items. */
export const group = (items: LayoutItem[], ids: string[]): LayoutChange[] => {
  if (ids.length < 2) return [];
  const letter = nextGroupLetter(items);
  return items.filter(i => ids.includes(i.id)).map(i => ({ ...pick(i), supersetGroup: letter }));
};

export const ungroup = (items: LayoutItem[], letter: string): LayoutChange[] =>
  items.filter(i => i.supersetGroup === letter).map(i => ({ ...pick(i), supersetGroup: null }));

/** Changes that swap an item with its neighbour in the same section; [] at the edges. */
export const moveItem = (items: LayoutItem[], id: string, direction: -1 | 1): LayoutChange[] => {
  const target = items.find(i => i.id === id);
  if (!target) return [];
  const section = sortLayout(items.filter(i => i.section === target.section));
  const index = section.findIndex(i => i.id === id);
  const neighbour = section[index + direction];
  if (!neighbour) return [];
  return [
    { ...pick(target), position: neighbour.position },
    { ...pick(neighbour), position: target.position },
  ];
};

/** Position for an item appended to a section. */
export const nextPosition = (items: LayoutItem[], section: string) =>
  Math.max(-1, ...items.filter(i => i.section === section).map(i => i.position)) + 1;
```

When two items share a position (e.g. after a restore), the swap keeps them equal. `sortLayout`'s stable order still shows them, and a later move or append fixes it. That's acceptable.

- [ ] **Step 4: Run to verify it passes** → PASS.

- [ ] **Step 5: Commit** (`feat(mobile): Add template layout helpers`, `Changelog: Feature`).

---

### Task 3: Shared UI pieces

**Files:**
- Create: `mobile/src/components/ui/ScreenHeader.tsx`, `Chips.tsx`, `Field.tsx`, `Sheet.tsx`
- Modify: `mobile/src/components/calendar/addSheet/ColorSwatches.tsx`

- [ ] **Step 1: `ScreenHeader.tsx`** (the same header markup as `app/settings.tsx`)

```tsx
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import React, { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";

export const ScreenHeader = ({ title, right }: { title: string; right?: ReactNode }) => (
  <View className="flex-row items-center px-5 pt-4 pb-2">
    <Pressable
      accessibilityLabel="Back"
      onPress={() => router.back()}
      className="items-center justify-center rounded-full size-11 bg-[#2c2c2b]"
    >
      <Ionicons name="chevron-back" size={20} color="#E5E5E7" />
    </Pressable>
    <P className="flex-1 text-xl text-center" fontFamily="Rubik-SemiBold" numberOfLines={1}>
      {title}
    </P>
    <View className="items-end min-w-11">{right}</View>
  </View>
);
```

Then replace the inline header in `app/settings.tsx` with `<ScreenHeader title="Settings" />`, dropping the now-unused `router` import if nothing else uses it.

- [ ] **Step 2: `Chips.tsx`**

```tsx
import clsx from "clsx";
import React from "react";
import { Pressable, View } from "react-native";
import { P } from "../P";

type Option<T extends string> = { value: T; label: string };

const Chip = ({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityState={{ selected }}
    onPress={onPress}
    className={clsx("px-3.5 h-9 justify-center rounded-full", selected ? "bg-primary" : "bg-[#3a3a39]")}
  >
    <P className={clsx("text-[15px]", selected ? "text-white" : "text-[#E5E5E7]")}>{label}</P>
  </Pressable>
);

export const ChoiceChips = <T extends string>({
  options, value, onChange,
}: { options: Option<T>[]; value: T | null; onChange: (value: T) => void }) => (
  <View className="flex-row flex-wrap gap-2">
    {options.map(o => (
      <Chip key={o.value} label={o.label} selected={o.value === value} onPress={() => onChange(o.value)} />
    ))}
  </View>
);

export const MultiChips = <T extends string>({
  options, values, onChange,
}: { options: Option<T>[]; values: T[]; onChange: (values: T[]) => void }) => (
  <View className="flex-row flex-wrap gap-2">
    {options.map(o => (
      <Chip
        key={o.value}
        label={o.label}
        selected={values.includes(o.value)}
        onPress={() =>
          onChange(values.includes(o.value) ? values.filter(v => v !== o.value) : [...values, o.value])
        }
      />
    ))}
  </View>
);

/** Turns a label record (labels.ts) into chip options. */
export const optionsOf = <T extends string>(labels: Record<T, string>): Option<T>[] =>
  (Object.keys(labels) as T[]).map(value => ({ value, label: labels[value] }));
```

- [ ] **Step 3: `Field.tsx`**

```tsx
import React from "react";
import { TextInput, TextInputProps, View } from "react-native";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";

export const Field = ({ label, ...props }: { label: string } & TextInputProps) => (
  <View className="gap-1.5">
    <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">{label}</P>
    <TextInput
      accessibilityLabel={label}
      placeholderTextColor="#8e8e93"
      cursorColor="#fff"
      className="h-[48px] px-4 rounded-[14px] text-base text-white bg-[#222221]"
      style={[inputTextStyle, { fontFamily: "Rubik-Regular" }]}
      {...props}
    />
  </View>
);

/** Parses a numeric field: "" → null, otherwise a finite number or null. */
export const toNumber = (text: string) => {
  const n = Number(text.replace(",", "."));
  return text.trim() === "" || !Number.isFinite(n) ? null : n;
};
```

- [ ] **Step 4: `Sheet.tsx`** (the same bottom-sheet shell as `AddSheet.tsx`)

```tsx
import React, { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const Sheet = ({
  visible, onClose, children, tall = false,
}: { visible: boolean; onClose: () => void; children: ReactNode; tall?: boolean }) => {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} onRequestClose={onClose} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" className="justify-end flex-1">
        <Pressable accessibilityLabel="Close" onPress={onClose} className="absolute inset-0 bg-neutral-950/80" />
        <View
          className="px-5 pt-2.5 rounded-t-[28px] bg-modal"
          style={{ paddingBottom: insets.bottom + 20, maxHeight: "92%", height: tall ? "92%" : undefined }}
        >
          <View className="self-center w-9 h-[5px] mb-5 rounded-full bg-[#48484a]" />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4">
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};
```

- [ ] **Step 5: `ColorSwatches` palette prop**

In `ColorSwatches.tsx`, add `palette?: Record<string, string>` to `Props`, destructure it with the default `palette = colors.events`, and use `Object.entries(palette)` instead of `Object.entries(colors.events)`. Existing callers don't change.

- [ ] **Step 6: Typecheck** (`npx tsc --noEmit`, clean), then **commit** (`feat(mobile): Add shared screen and form components`, `Changelog: Feature`).

---

### Task 4: Equipment screen

**Files:**
- Create: `mobile/src/components/equipment/BandPicture.tsx`, `EquipmentForm.tsx`, `mobile/app/equipment.tsx`
- Modify: `mobile/app/_layout.tsx:120-123`, `mobile/app/settings.tsx`

- [ ] **Step 1: `BandPicture.tsx`**

```tsx
import React from "react";
import { View } from "react-native";
import type { BandImage } from "../../workout/labels";

const THICKNESS: Record<BandImage, number> = {
  "band-thin": 3,
  "band-medium": 6,
  "band-thick": 9,
  "band-extra-thick": 13,
};

/** A band drawn as a loop in its colour; thicker loop = stronger band. */
export const BandPicture = ({ image, color, size = 40 }: { image: string; color: string; size?: number }) => (
  <View
    accessibilityElementsHidden
    style={{
      width: size,
      height: size * 0.62,
      borderRadius: size,
      borderWidth: (THICKNESS[image as BandImage] ?? 6) * (size / 40),
      borderColor: color,
    }}
  />
);
```

- [ ] **Step 2: `EquipmentForm.tsx`**

```tsx
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import type { EquipmentInput } from "../../db/equipment";
import type { SelectEquipment } from "../../db/types";
import { BAND_IMAGES, STRENGTH_LABEL, STRENGTHS } from "../../workout/labels";
import { ColorSwatches } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { ChoiceChips, optionsOf } from "../ui/Chips";
import { Field, toNumber } from "../ui/Field";
import { BandPicture } from "./BandPicture";

// Common band colours (Gornation and most brands colour-code by strength)
export const BAND_COLORS = {
  yellow: "#eab308", red: "#dc2626", black: "#27272a", purple: "#7c3aed",
  green: "#16a34a", blue: "#2563eb", orange: "#ea580c", grey: "#a1a1aa",
};

// Default picture per strength; the user can still pick another
const IMAGE_FOR: Record<(typeof STRENGTHS)[number], string> = {
  light: "band-thin", medium: "band-medium", heavy: "band-thick", extra_heavy: "band-extra-thick",
};

export const EquipmentForm = ({
  initial, onSave, onCancel, onRemove,
}: {
  initial?: SelectEquipment;
  onSave: (input: EquipmentInput) => void;
  onCancel: () => void;
  onRemove?: () => void;
}) => {
  const [name, setName] = useState(initial?.name ?? "");
  const [brand, setBrand] = useState(initial?.brand ?? "");
  const [strength, setStrength] = useState(initial?.strength ?? "medium");
  const [color, setColor] = useState(initial?.color ?? BAND_COLORS.red);
  const [image, setImage] = useState(initial?.image ?? "band-medium");
  const [assistKg, setAssistKg] = useState(initial?.assistKg?.toString() ?? "");
  const trimmed = name.trim();

  return (
    <View className="gap-4">
      <View className="flex-row items-center gap-3">
        <BandPicture image={image} color={color} size={56} />
        <P className="flex-1 text-xl" fontFamily="Rubik-SemiBold">
          {initial ? "Edit band" : "New band"}
        </P>
      </View>
      <Field label="Name" placeholder="e.g. Gornation heavy" value={name} onChangeText={setName} autoFocus={!initial} />
      <Field label="Brand (optional)" placeholder="e.g. Gornation" value={brand} onChangeText={setBrand} />
      <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">Strength</P>
      <ChoiceChips
        options={optionsOf(STRENGTH_LABEL)}
        value={strength as (typeof STRENGTHS)[number]}
        onChange={s => {
          setStrength(s);
          setImage(IMAGE_FOR[s]);
        }}
      />
      <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">Picture</P>
      <View className="flex-row gap-3">
        {BAND_IMAGES.map(img => (
          <Pressable
            key={img}
            accessibilityLabel={img}
            accessibilityState={{ selected: img === image }}
            onPress={() => setImage(img)}
            className="items-center justify-center p-2 rounded-[12px]"
            style={{ borderWidth: 2, borderColor: img === image ? "#fff" : "transparent" }}
          >
            <BandPicture image={img} color={color} />
          </Pressable>
        ))}
      </View>
      <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">Colour</P>
      <ColorSwatches palette={BAND_COLORS} selected={color} onSelect={setColor} />
      <Field
        label="Assistance kg (optional)"
        placeholder="e.g. 25"
        keyboardType="decimal-pad"
        value={assistKg}
        onChangeText={setAssistKg}
      />
      <View className="flex-row gap-2.5">
        {onRemove && (
          <Pressable onPress={onRemove} className="items-center justify-center px-4 h-[52px] rounded-[14px] bg-[#3a2321]">
            <P className="text-base text-[#ff6961]" fontFamily="Rubik-Medium">Remove</P>
          </Pressable>
        )}
        <Pressable onPress={onCancel} className="items-center justify-center flex-1 h-[52px] rounded-[14px] bg-[#2c2c2b]">
          <P className="text-base" fontFamily="Rubik-Medium">Cancel</P>
        </Pressable>
        <Pressable
          disabled={!trimmed}
          onPress={() =>
            onSave({ name: trimmed, brand: brand.trim() || null, strength, color, image, assistKg: toNumber(assistKg) })
          }
          className="items-center justify-center flex-1 h-[52px] rounded-[14px]"
          style={{ backgroundColor: trimmed ? "#0A84FF" : "#3a3a39" }}
        >
          <P className="text-base text-white" fontFamily="Rubik-SemiBold">Save</P>
        </Pressable>
      </View>
    </View>
  );
};
```

- [ ] **Step 3: `app/equipment.tsx`**

```tsx
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BandPicture } from "../src/components/equipment/BandPicture";
import { EquipmentForm } from "../src/components/equipment/EquipmentForm";
import { P } from "../src/components/P";
import { ScreenHeader } from "../src/components/ui/ScreenHeader";
import { Sheet } from "../src/components/ui/Sheet";
import { Divider, Section } from "../src/settings/SettingsRows";
import {
  createEquipment, EquipmentInput, loadEquipment, removeEquipment, updateEquipment,
} from "../src/db/equipment";
import type { SelectEquipment } from "../src/db/types";
import { STRENGTH_LABEL } from "../src/workout/labels";

export default function EquipmentScreen() {
  const [items, setItems] = useState<SelectEquipment[]>([]);
  const [editing, setEditing] = useState<SelectEquipment | "new" | null>(null);

  const reload = useCallback(async () => setItems(await loadEquipment()), []);
  useEffect(() => {
    reload();
  }, [reload]);

  const active = items.filter(e => !e.archived);

  const save = async (input: EquipmentInput) => {
    // max+1, not a count: deletes and archived bands leave gaps, and equal positions break the arrows
    if (editing === "new") await createEquipment(input, Math.max(-1, ...items.map(e => e.position)) + 1);
    else if (editing) await updateEquipment(editing.id, input);
    setEditing(null);
    reload();
  };

  const move = async (index: number, direction: -1 | 1) => {
    const a = active[index];
    const b = active[index + direction];
    if (!a || !b) return;
    await updateEquipment(a.id, { position: b.position });
    await updateEquipment(b.id, { position: a.position });
    reload();
  };

  const remove = (item: SelectEquipment) =>
    Alert.alert(`Remove ${item.name}?`, "Logged sets keep showing it.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await removeEquipment(item.id);
          setEditing(null);
          reload();
        },
      },
    ]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader
        title="Equipment"
        right={
          <Pressable accessibilityLabel="Add band" onPress={() => setEditing("new")} className="items-center justify-center rounded-full size-11 bg-primary">
            <Ionicons name="add" size={22} color="#fff" />
          </Pressable>
        }
      />
      <ScrollView contentContainerClassName="gap-7 px-5 pt-4 pb-10">
        {active.length === 0 ? (
          <P className="text-center text-[#a1a1a6]">No bands yet. Tap + to add the bands you train with.</P>
        ) : (
          <Section title="Bands">
            {active.map((item, i) => (
              <View key={item.id}>
                {i > 0 && <Divider />}
                <View className="flex-row items-center gap-3.5 px-4 min-h-[64px]">
                  <Pressable onPress={() => setEditing(item)} className="flex-row items-center flex-1 gap-3.5 py-3">
                    <BandPicture image={item.image} color={item.color} />
                    <View className="flex-1">
                      <P className="text-[17px]">{item.name}</P>
                      <P className="text-sm text-[#a1a1a6]">
                        {[item.brand, STRENGTH_LABEL[item.strength as keyof typeof STRENGTH_LABEL], item.assistKg ? `~${item.assistKg} kg` : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </P>
                    </View>
                  </Pressable>
                  <Pressable accessibilityLabel="Move up" disabled={i === 0} onPress={() => move(i, -1)} style={{ opacity: i === 0 ? 0.3 : 1 }}>
                    <Ionicons name="chevron-up" size={20} color="#E5E5E7" />
                  </Pressable>
                  <Pressable accessibilityLabel="Move down" disabled={i === active.length - 1} onPress={() => move(i, 1)} style={{ opacity: i === active.length - 1 ? 0.3 : 1 }}>
                    <Ionicons name="chevron-down" size={20} color="#E5E5E7" />
                  </Pressable>
                </View>
              </View>
            ))}
          </Section>
        )}
      </ScrollView>
      <Sheet visible={editing !== null} onClose={() => setEditing(null)}>
        {editing !== null && (
          <EquipmentForm
            initial={editing === "new" ? undefined : editing}
            onSave={save}
            onCancel={() => setEditing(null)}
            onRemove={editing === "new" ? undefined : () => remove(editing)}
          />
        )}
      </Sheet>
    </SafeAreaView>
  );
}
```

Plan 3's set editor reuses `EquipmentForm` inside a `Sheet` for "Add your bands".

- [ ] **Step 4: Register the screens and link them from Settings**

In `mobile/app/_layout.tsx`, inside `<Stack>` after the `settings` screen:

```tsx
                <Stack.Screen name="equipment" options={{ headerShown: false }} />
                <Stack.Screen name="exercises" options={{ headerShown: false }} />
                <Stack.Screen name="presets/[id]" options={{ headerShown: false }} />
```

In `mobile/app/settings.tsx`, add a section above "Data":

```tsx
        <Section title="Training">
          <Row icon="barbell-outline" title="Exercises" subtitle="Your exercise library" onPress={() => router.push("/exercises")} />
          <Divider />
          <Row icon="git-commit-outline" title="Equipment" subtitle="Your bands" onPress={() => router.push("/equipment")} />
        </Section>
```

Keep or restore `import { router } from "expo-router";`. Until Task 5 adds `app/exercises.tsx`, create it as a placeholder: `export default function ExercisesScreen() { return null; }`.

Typed routes are on (`app.config.ts` `experiments.typedRoutes`), and `tsc` reads `.expo/types/router.d.ts`. Only Metro regenerates that file, so after adding route files run `npx expo start` (or keep it running) until it has bundled once, then run `npx tsc --noEmit`. Without this, `router.push("/equipment")` fails tsc although the file exists.

- [ ] **Step 5: Check on the device**

1. Settings → Equipment → +. Add "Gornation heavy" (Gornation, Heavy, green, 25 kg). The row shows a thick green loop and "Gornation · Heavy · ~25 kg".
2. Add two more bands, reorder them with the arrows, and close and reopen the screen. The order is kept.
3. Tap a band, change its colour, and save. The change shows. Then Remove → the band is gone (it has no history, so it's deleted).

- [ ] **Step 6: Commit** (`feat(mobile): Add equipment screen for bands`, `Changelog: Feature`).

---

### Task 5: Exercise library screen

**Files:**
- Create: `mobile/src/components/exercises/ExerciseForm.tsx`, `mobile/src/components/exercises/ExercisePicker.tsx`
- Replace: `mobile/app/exercises.tsx` (the Task 4 placeholder)

- [ ] **Step 1: `ExerciseForm.tsx`**

```tsx
import React, { useState } from "react";
import { Pressable, Switch, View } from "react-native";
import type { ExerciseInput } from "../../db/exercises";
import { parseAreas } from "../../db/exercises";
import type { Area, ExerciseKind, LoadStyle, Pattern, SelectExercise } from "../../db/types";
import { AREA_LABEL, KIND_LABEL, LOAD_STYLE_LABEL, PATTERN_LABEL } from "../../workout/labels";
import { P } from "../P";
import { ChoiceChips, MultiChips, optionsOf } from "../ui/Chips";
import { Field } from "../ui/Field";

const Label = ({ children }: { children: string }) => (
  <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">{children}</P>
);

export const ExerciseForm = ({
  initial, initialName = "", onSave, onCancel, onRemove,
}: {
  initial?: SelectExercise;
  initialName?: string;
  onSave: (input: ExerciseInput) => void;
  onCancel: () => void;
  onRemove?: () => void;
}) => {
  const [name, setName] = useState(initial?.name ?? initialName);
  const [kind, setKind] = useState<ExerciseKind>((initial?.kind as ExerciseKind) ?? "reps");
  const [perSide, setPerSide] = useState(initial?.perSide ?? false);
  const [loadStyle, setLoadStyle] = useState<LoadStyle>((initial?.loadStyle as LoadStyle) ?? "bodyweight");
  const [pattern, setPattern] = useState<Pattern | null>((initial?.pattern as Pattern) ?? null);
  const [areas, setAreas] = useState<Area[]>(initial ? parseAreas(initial) : []);
  const trimmed = name.trim();
  const valid = !!trimmed && !!pattern;

  return (
    <View className="gap-4">
      <P className="text-xl" fontFamily="Rubik-SemiBold">{initial ? "Edit exercise" : "New exercise"}</P>
      <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Ring dip" autoFocus={!initial} />
      <Label>Type</Label>
      <ChoiceChips options={optionsOf(KIND_LABEL)} value={kind} onChange={setKind} />
      <Label>Load</Label>
      <ChoiceChips options={optionsOf(LOAD_STYLE_LABEL)} value={loadStyle} onChange={setLoadStyle} />
      <View className="flex-row items-center justify-between">
        <P className="text-[17px]">Per side (left / right)</P>
        <Switch value={perSide} onValueChange={setPerSide} trackColor={{ true: "#0A84FF", false: "#48484a" }} thumbColor="#fff" />
      </View>
      <Label>Movement pattern</Label>
      <ChoiceChips options={optionsOf(PATTERN_LABEL)} value={pattern} onChange={setPattern} />
      <Label>Stressed areas</Label>
      <MultiChips options={optionsOf(AREA_LABEL)} values={areas} onChange={setAreas} />
      <View className="flex-row gap-2.5">
        {onRemove && (
          <Pressable onPress={onRemove} className="items-center justify-center px-4 h-[52px] rounded-[14px] bg-[#3a2321]">
            <P className="text-base text-[#ff6961]" fontFamily="Rubik-Medium">Remove</P>
          </Pressable>
        )}
        <Pressable onPress={onCancel} className="items-center justify-center flex-1 h-[52px] rounded-[14px] bg-[#2c2c2b]">
          <P className="text-base" fontFamily="Rubik-Medium">Cancel</P>
        </Pressable>
        <Pressable
          disabled={!valid}
          onPress={() => pattern && onSave({ name: trimmed, kind, perSide, loadStyle, pattern, areas })}
          className="items-center justify-center flex-1 h-[52px] rounded-[14px]"
          style={{ backgroundColor: valid ? "#0A84FF" : "#3a3a39" }}
        >
          <P className="text-base text-white" fontFamily="Rubik-SemiBold">Save</P>
        </Pressable>
      </View>
    </View>
  );
};
```

- [ ] **Step 2: `ExercisePicker.tsx`** (used by the library screen and the template editor)

```tsx
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState } from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import { PATTERNS, type Pattern, type SelectExercise } from "../../db/types";
import { groupByPattern, searchExercises } from "../../workout/exerciseSearch";
import { PATTERN_LABEL } from "../../workout/labels";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { ChoiceChips } from "../ui/Chips";

export const ExercisePicker = ({
  exercises, onPick, onCreate, includeArchived = false,
}: {
  exercises: SelectExercise[];
  onPick: (exercise: SelectExercise) => void;
  /** Offered when the search has no exact match; receives the typed name. */
  onCreate: (name: string) => void;
  includeArchived?: boolean;
}) => {
  const [query, setQuery] = useState("");
  const [pattern, setPattern] = useState<Pattern | null>(null);
  const matches = searchExercises(exercises, query, pattern, { includeArchived });
  const trimmed = query.trim();
  // Only names the user can see count, so an archived exercise's name doesn't hide Create
  const exact = matches.some(e => e.name.toLowerCase() === trimmed.toLowerCase());

  return (
    <View className="flex-1 gap-3">
      <TextInput
        accessibilityLabel="Search exercises"
        placeholder="Search exercises"
        placeholderTextColor="#8e8e93"
        cursorColor="#fff"
        value={query}
        onChangeText={setQuery}
        className="h-12 rounded-[14px] px-4 text-base text-white bg-[#2c2c2b]"
        style={[inputTextStyle, { fontFamily: "Rubik-Regular" }]}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="grow-0">
        <ChoiceChips
          options={[{ value: "all", label: "All" }, ...PATTERNS.map(p => ({ value: p, label: PATTERN_LABEL[p] }))]}
          value={pattern ?? "all"}
          onChange={v => setPattern(v === "all" ? null : (v as Pattern))}
        />
      </ScrollView>
      <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
        {trimmed && !exact && (
          <Pressable onPress={() => onCreate(trimmed)} className="flex-row items-center gap-3 h-[52px]">
            <Ionicons name="add-circle-outline" size={22} color="#0A84FF" />
            <P className="text-[17px] text-primary">Create "{trimmed}"</P>
          </Pressable>
        )}
        {groupByPattern(matches).map(g => (
          <View key={g.pattern}>
            <P className="pt-4 pb-1.5 text-[13px] uppercase tracking-wider text-[#a1a1a6]">{PATTERN_LABEL[g.pattern]}</P>
            {g.items.map(e => (
              <Pressable key={e.id} onPress={() => onPick(e)} className="flex-row items-center h-[48px] border-b border-[#2f2f2e]">
                <P className="flex-1 text-[17px]" style={{ opacity: e.archived ? 0.45 : 1 }} numberOfLines={1}>
                  {e.name}
                  {e.archived ? " (archived)" : ""}
                </P>
              </Pressable>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
};
```

`ChoiceChips` wraps by default. Inside the horizontal `ScrollView`, give its root `flex-nowrap`: add an optional `wrap = true` prop to `ChoiceChips` that switches the class between `flex-wrap` and `flex-nowrap`, and pass `wrap={false}` here.

- [ ] **Step 3: `app/exercises.tsx`**

```tsx
import React, { useCallback, useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ExerciseForm } from "../src/components/exercises/ExerciseForm";
import { ExercisePicker } from "../src/components/exercises/ExercisePicker";
import { ScreenHeader } from "../src/components/ui/ScreenHeader";
import { Sheet } from "../src/components/ui/Sheet";
import { createExercise, ExerciseInput, loadExercises, removeExercise, updateExercise } from "../src/db/exercises";
import type { SelectExercise } from "../src/db/types";

export default function ExercisesScreen() {
  const [exercises, setExercises] = useState<SelectExercise[]>([]);
  const [editing, setEditing] = useState<SelectExercise | { newName: string } | null>(null);

  const reload = useCallback(async () => setExercises(await loadExercises()), []);
  useEffect(() => {
    reload();
  }, [reload]);

  const isNew = editing !== null && "newName" in editing;

  const save = async (input: ExerciseInput) => {
    if (!editing) return;
    // Narrow in the condition itself; a separate boolean doesn't narrow `editing`
    if ("newName" in editing) await createExercise(input);
    else await updateExercise(editing.id, { ...input, archived: false });
    setEditing(null);
    reload();
  };

  const remove = (exercise: SelectExercise) =>
    Alert.alert(`Remove ${exercise.name}?`, "If it has history it is archived instead, and old workouts keep it.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await removeExercise(exercise.id);
          setEditing(null);
          reload();
        },
      },
    ]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title="Exercises" />
      <View className="flex-1 px-5 pt-2">
        <ExercisePicker
          exercises={exercises}
          includeArchived
          onPick={setEditing}
          onCreate={name => setEditing({ newName: name })}
        />
      </View>
      <Sheet visible={editing !== null} onClose={() => setEditing(null)} tall>
        {editing !== null && (
          <ExerciseForm
            initial={isNew ? undefined : (editing as SelectExercise)}
            initialName={isNew ? (editing as { newName: string }).newName : ""}
            onSave={save}
            onCancel={() => setEditing(null)}
            onRemove={isNew ? undefined : () => remove(editing as SelectExercise)}
          />
        )}
      </Sheet>
    </SafeAreaView>
  );
}
```

Saving an archived exercise un-archives it (`archived: false`), which is the way back from archive.

- [ ] **Step 4: Check on the device**

1. Settings → Exercises. The 84 seed exercises are grouped by pattern. The "Vertical push" chip filters the list. Clear the filter, then search "dip": it shows Ring dip, Dip and Bench dip.
2. Type "Archer pull-up" → Create → pick Vertical pull and Elbow + Shoulder → save. It appears under Vertical pull.
3. Open it and Remove → it's gone (no history, so it's deleted).

- [ ] **Step 5: Commit** (`feat(mobile): Add exercise library screen`, `Changelog: Feature`).

---

### Task 6: Template editor

**Files:**
- Create: `mobile/src/components/templates/TemplateItemCard.tsx`, `mobile/app/presets/[id].tsx`
- Modify: `AllPresetsView.tsx`, `EditPresetsView.tsx`, `AddSheet.tsx`

- [ ] **Step 1: `TemplateItemCard.tsx`**

```tsx
import Ionicons from "@expo/vector-icons/Ionicons";
import clsx from "clsx";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import type { ExerciseKind, SelectExercise, SelectTemplateItem, Section } from "../../db/types";
import { formatTarget } from "../../workout/formatTarget";
import { SECTION_LABEL } from "../../workout/labels";
import { P } from "../P";
import { ChoiceChips, optionsOf } from "../ui/Chips";
import { Field, toNumber } from "../ui/Field";

type Changes = Partial<Pick<SelectTemplateItem, "section" | "sets" | "targetMin" | "targetMax" | "restSec" | "note">>;

export const TemplateItemCard = ({
  item, exercise, selected, onToggleSelect, onChange, onMove, onRemove, canMoveUp, canMoveDown,
}: {
  item: SelectTemplateItem;
  exercise: SelectExercise | undefined;
  selected: boolean;
  onToggleSelect: () => void;
  onChange: (changes: Changes) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const kind = (exercise?.kind ?? "reps") as ExerciseKind;
  const unit = kind === "reps" ? "reps" : kind === "time" ? "seconds" : "minutes";

  return (
    <View className={clsx("rounded-[18px] bg-[#2c2c2b] overflow-hidden", selected && "border-2 border-primary")}>
      <View className="flex-row items-center gap-2 px-3 min-h-[60px]">
        <Pressable accessibilityLabel="Select for superset" onPress={onToggleSelect} hitSlop={6}>
          <Ionicons name={selected ? "checkbox" : "square-outline"} size={22} color={selected ? "#0A84FF" : "#8e8e93"} />
        </Pressable>
        {item.supersetGroup && (
          <View className="items-center justify-center rounded-md size-6 bg-[#3a3a39]">
            <P className="text-[13px]" fontFamily="Rubik-SemiBold">{item.supersetGroup}</P>
          </View>
        )}
        <Pressable onPress={() => setOpen(o => !o)} className="flex-1 py-2">
          <P className="text-[17px]" numberOfLines={1}>{exercise?.name ?? "Unknown exercise"}</P>
          <P className="text-sm text-[#a1a1a6]">
            {formatTarget(kind, item.sets, item.targetMin, item.targetMax, item.restSec)}
          </P>
        </Pressable>
        <Pressable accessibilityLabel="Move up" disabled={!canMoveUp} onPress={() => onMove(-1)} style={{ opacity: canMoveUp ? 1 : 0.3 }}>
          <Ionicons name="chevron-up" size={20} color="#E5E5E7" />
        </Pressable>
        <Pressable accessibilityLabel="Move down" disabled={!canMoveDown} onPress={() => onMove(1)} style={{ opacity: canMoveDown ? 1 : 0.3 }}>
          <Ionicons name="chevron-down" size={20} color="#E5E5E7" />
        </Pressable>
      </View>
      {open && (
        <View className="gap-3 px-4 pb-4">
          <ChoiceChips
            options={optionsOf(SECTION_LABEL)}
            value={item.section as Section}
            onChange={section => onChange({ section })}
          />
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Field label="Sets" keyboardType="number-pad" defaultValue={String(item.sets)} onEndEditing={e => onChange({ sets: toNumber(e.nativeEvent.text) ?? item.sets })} />
            </View>
            <View className="flex-1">
              <Field label={`Min ${unit}`} keyboardType="number-pad" defaultValue={item.targetMin?.toString() ?? ""} onEndEditing={e => onChange({ targetMin: toNumber(e.nativeEvent.text) })} />
            </View>
            <View className="flex-1">
              <Field label={`Max ${unit}`} keyboardType="number-pad" defaultValue={item.targetMax?.toString() ?? ""} onEndEditing={e => onChange({ targetMax: toNumber(e.nativeEvent.text) })} />
            </View>
          </View>
          <Field
            label={item.supersetGroup ? "Rest (s, after the group's last exercise)" : "Rest (seconds)"}
            keyboardType="number-pad"
            defaultValue={item.restSec?.toString() ?? ""}
            onEndEditing={e => onChange({ restSec: toNumber(e.nativeEvent.text) })}
          />
          <Field label="Note" placeholder="e.g. rings 7, 55 cm from wall" defaultValue={item.note ?? ""} onEndEditing={e => onChange({ note: e.nativeEvent.text.trim() || null })} />
          <Pressable onPress={onRemove} className="flex-row items-center self-start gap-1.5 px-3.5 h-10 rounded-full bg-[#3a2321]">
            <Ionicons name="trash-outline" size={16} color="#ff6961" />
            <P className="text-[15px] text-[#ff6961]">Remove from template</P>
          </Pressable>
        </View>
      )}
    </View>
  );
};
```

- [ ] **Step 2: `app/presets/[id].tsx`**

```tsx
import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ExerciseForm } from "../../src/components/exercises/ExerciseForm";
import { ExercisePicker } from "../../src/components/exercises/ExercisePicker";
import { P } from "../../src/components/P";
import { TemplateItemCard } from "../../src/components/templates/TemplateItemCard";
import { ScreenHeader } from "../../src/components/ui/ScreenHeader";
import { Sheet } from "../../src/components/ui/Sheet";
import { createExercise, loadExercises } from "../../src/db/exercises";
import { addTemplateItem, loadTemplate, removeTemplateItem, saveTemplateLayout, updateTemplateItem } from "../../src/db/templates";
import type { SelectExercise, SelectTemplateItem } from "../../src/db/types";
import { useEvent } from "../../src/hooks/EventContext";
import { SECTION_LABEL, SECTIONS } from "../../src/workout/labels";
import { group, moveItem, nextPosition, sortLayout, ungroup } from "../../src/workout/templateLayout";

export default function TemplateEditorScreen() {
  const presetId = Number(useLocalSearchParams<{ id: string }>().id);
  const { presets } = useEvent();
  const preset = presets.find(p => p.id === presetId);

  const [items, setItems] = useState<SelectTemplateItem[]>([]);
  const [exercises, setExercises] = useState<SelectExercise[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [creatingName, setCreatingName] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [t, e] = await Promise.all([loadTemplate(presetId), loadExercises()]);
    setItems(t);
    setExercises(e);
  }, [presetId]);
  useEffect(() => {
    reload();
  }, [reload]);

  const byId = useMemo(() => new Map(exercises.map(e => [e.id, e])), [exercises]);
  const sorted = sortLayout(items);

  const add = async (exercise: SelectExercise) => {
    await addTemplateItem({
      presetId, exerciseId: exercise.id, section: "main", position: nextPosition(items, "main"),
      supersetGroup: null, sets: 3, targetMin: null, targetMax: null, restSec: null, note: null,
    });
    setPicking(false);
    reload();
  };

  const applyLayout = async (changes: ReturnType<typeof moveItem>) => {
    if (!changes.length) return;
    saveTemplateLayout(changes);
    setSelected([]);
    reload();
  };

  // A section change puts the item at the end of its new section
  const change = async (item: SelectTemplateItem, changes: Parameters<typeof updateTemplateItem>[1]) => {
    const moved = changes.section && changes.section !== item.section;
    await updateTemplateItem(item.id, moved ? { ...changes, position: nextPosition(items, changes.section!) } : changes);
    reload();
  };

  const selectedGroups = [...new Set(items.filter(i => selected.includes(i.id)).map(i => i.supersetGroup).filter(Boolean))] as string[];

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScreenHeader title={preset?.title ?? "Template"} />
      <ScrollView contentContainerClassName="gap-3 px-5 pt-4 pb-32">
        {sorted.length === 0 && (
          <P className="text-center text-[#a1a1a6]">
            No exercises yet. Without exercises this preset stays a plain calendar event.
          </P>
        )}
        {SECTIONS.map(section => {
          const inSection = sorted.filter(i => i.section === section);
          if (!inSection.length) return null;
          return (
            <View key={section} className="gap-2">
              <P className="pt-3 text-[13px] uppercase tracking-wider text-[#a1a1a6]">{SECTION_LABEL[section]}</P>
              {inSection.map((item, i) => (
                <TemplateItemCard
                  key={item.id}
                  item={item}
                  exercise={byId.get(item.exerciseId)}
                  selected={selected.includes(item.id)}
                  onToggleSelect={() => setSelected(s => (s.includes(item.id) ? s.filter(x => x !== item.id) : [...s, item.id]))}
                  onChange={c => change(item, c)}
                  onMove={d => applyLayout(moveItem(items, item.id, d))}
                  onRemove={async () => {
                    await removeTemplateItem(item.id);
                    reload();
                  }}
                  canMoveUp={i > 0}
                  canMoveDown={i < inSection.length - 1}
                />
              ))}
            </View>
          );
        })}
      </ScrollView>

      <View className="absolute bottom-0 left-0 right-0 flex-row gap-2.5 px-5 pt-3 pb-8 bg-background">
        {selected.length >= 2 ? (
          <Pressable onPress={() => applyLayout(group(items, selected))} className="items-center justify-center flex-1 h-[52px] rounded-[14px] bg-[#2c2c2b]">
            <P className="text-base" fontFamily="Rubik-Medium">Group as superset</P>
          </Pressable>
        ) : selectedGroups.length > 0 ? (
          <Pressable onPress={() => applyLayout(selectedGroups.flatMap(g => ungroup(items, g)))} className="items-center justify-center flex-1 h-[52px] rounded-[14px] bg-[#2c2c2b]">
            <P className="text-base" fontFamily="Rubik-Medium">Ungroup {selectedGroups.join(", ")}</P>
          </Pressable>
        ) : null}
        <Pressable onPress={() => setPicking(true)} className="flex-row items-center justify-center flex-1 gap-2 h-[52px] rounded-[14px] bg-primary">
          <Ionicons name="add" size={20} color="#fff" />
          <P className="text-base text-white" fontFamily="Rubik-SemiBold">Exercise</P>
        </Pressable>
      </View>

      <Sheet visible={picking} onClose={() => { setPicking(false); setCreatingName(null); }} tall>
        {creatingName !== null ? (
          <ExerciseForm
            initialName={creatingName}
            onCancel={() => setCreatingName(null)}
            onSave={async input => {
              const created = await createExercise(input);
              setCreatingName(null);
              await add(created);
            }}
          />
        ) : (
          <View className="h-[600px]">
            <ExercisePicker exercises={exercises} onPick={add} onCreate={setCreatingName} />
          </View>
        )}
      </Sheet>
    </SafeAreaView>
  );
}
```

`Sheet` wraps its children in a `ScrollView`, and `ExercisePicker` has its own `ScrollView`. The fixed `h-[600px]` stops the nested list from collapsing. If scrolling inside the picker fights the outer sheet on the device, add a `scroll={false}` prop to `Sheet` that renders a plain `View` instead, and pass it here.

- [ ] **Step 3: Entry points from the add sheet**

`AllPresetsView.tsx`: add `onOpenTemplate: (preset: SelectPreset) => void` to the view's `Props`. `PresetRow` gets its own prop `onOpenTemplate: () => void` (no argument), and `row()` passes `onOpenTemplate={() => onOpenTemplate(preset)}`. Render this button before the pin button in `PresetRow`:

```tsx
    <Pressable
      accessibilityLabel={`Exercises for ${preset.title}`}
      onPress={onOpenTemplate}
      className="items-center justify-center size-11"
    >
      <Ionicons name="barbell-outline" size={20} color="#8e8e93" />
    </Pressable>
```

`EditPresetsView.tsx`: add `onOpenTemplate: (preset: SelectPreset) => void` to `Props`. In the editing card's button row (before the `<View className="flex-1" />` spacer), add:

```tsx
            <Pressable
              accessibilityLabel={`Exercises for ${editing.title}`}
              onPress={() => {
                commitTitle();
                onOpenTemplate(editing);
              }}
              className="flex-row items-center gap-1.5 px-3.5 h-11 rounded-full bg-[#2c2c2b]"
            >
              <Ionicons name="barbell-outline" size={18} color="#E5E5E7" />
              <P className="text-base" fontFamily="Rubik-Medium">Exercises</P>
            </Pressable>
```

`AddSheet.tsx`: add `import { router } from "expo-router";` and

```ts
  const openTemplate = (preset: SelectPreset) => {
    close();
    router.push(`/presets/${preset.id}`);
  };
```

Pass `onOpenTemplate={openTemplate}` to both views.

- [ ] **Step 4: Typecheck and run all tests** (`npx tsc --noEmit && npx jest --watchAll=false`) → clean. Let Metro bundle once first (`npx expo start`) so the typed routes include `/presets/[id]`; see Task 4 Step 4.

- [ ] **Step 5: Check on the device**

1. Add sheet → Edit pinned → Push → **Exercises**. The editor opens with "No exercises yet".
2. + Exercise → search "ring dip" → pick it. It appears under Main as "3 sets". Expand it and set sets 3, min 6, max 8, rest 180. The line reads "3 × 6–8 · rest 3 min".
3. Add Wall handstand and set its section to Warm-up. It moves into the Warm-up group above Main.
4. Add Push-up and Pseudo planche push-up, tick both → Group as superset. Both show an "A" badge. Tick one → Ungroup A → the badges are gone.
5. Reorder Main items with the arrows. Leave the screen and come back: the order is kept.
6. In the picker, type "Archer push-up" → Create → save → it's added to the template.
7. Add sheet → All presets → the barbell button on an unpinned preset opens its editor too.
8. Save a backup. `templateItems` lists the rows.

- [ ] **Step 6: Commit** (`feat(mobile): Add template editor for presets`, `Changelog: Feature`).

---

## Self-review against the spec

| Spec item | Task |
|---|---|
| §2 Settings → Equipment: list with picture, colour, strength; add, edit, reorder, archive | 4 (archive via `removeEquipment`, plan 1) |
| §2 band picture tinted in band colour | 4 (`BandPicture`) |
| §3 library grouped by pattern, with search; create/edit with all fields; archive once used | 1, 5 |
| §3 template editor route, entry from AllPresetsView and EditPresetsView | 6 |
| §3 + Exercise with pattern filter and inline create | 5 (`ExercisePicker`), 6 |
| §3 section, sets, target range, rest, note per item | 6 (`TemplateItemCard`) |
| §3 supersets group/ungroup with next free letter | 2, 6 |
| §3 reorder within a section | 2, 6 (arrows; drag deferred, see Deviations) |
| §3 Start now; §2 "Add your bands" from the set editor | plan 3 |
