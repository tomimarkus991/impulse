import React, { MutableRefObject, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Keyboard, Pressable, View } from "react-native";
import Sortable from "react-native-sortables";
import { exerciseInfo } from "../../db/exerciseInfo";
import {
  deleteImageFile,
  pickExerciseImage,
  pickImageFile,
  removeExerciseImage,
} from "../../db/exerciseImages";
import type { ExerciseInput } from "../../db/exercises";
import { hasLoggedSets, parseAreas } from "../../db/exercises";
import { exerciseSettings } from "../../db/exerciseSettings";
import {
  GLUTE_PARTS,
  type Area,
  type ExerciseKind,
  type GlutePart,
  type LoadStyle,
  type Muscle,
  type Pattern,
  type SelectExercise,
} from "../../db/types";
import {
  EQUIPMENT,
  equipmentGroup,
  LEVELS,
  type Equipment,
  type Level,
} from "../../workout/exerciseFilter";
import {
  canGoOn,
  changedPages,
  type FormPage,
  PAGE_TITLE,
  PAGES,
  pageAfter,
  pageBefore,
  TAB_LABEL,
} from "../../workout/exerciseFormSteps";
import {
  AREA_LABEL,
  GLUTE_PART_LABEL,
  KIND_SHORT,
  MUSCLE_LABEL,
  PATTERN_LABEL,
} from "../../workout/labels";
import { MAX_SETTINGS, settingSummary, type ExerciseSetting } from "../../workout/settings";
import { P } from "../P";
import { ChoiceChips, MultiChips, optionsOf } from "../ui/Chips";
import { Field } from "../ui/Field";
import { Icon } from "../ui/Icon";
import { cardLift, RealButton } from "../ui/RealButton";
import { SheetScrollView } from "../ui/Sheet";
import { SlidingTabs } from "../ui/SlidingTabs";
import { ALSO_COLOR, BodyMap, MAIN_COLOR } from "./BodyMap";
import { EquipmentIcon } from "./EquipmentIcon";
import { EQUIPMENT_LABEL, LEVEL_LABEL } from "./ExerciseFilterPanel";
import { Picture } from "./ExercisePicture";
import { SettingSheet } from "./SettingSheet";
import { LivingFace } from "../ui/LivingFace";

const KIND_HELP: Record<ExerciseKind, string> = {
  reps: "You count repetitions each set, like pull-ups.",
  time: "You hold a position for seconds, like a plank.",
  duration: "You keep going for minutes, like a jump rope session.",
  distance: "You log km, time and average heart rate, like a run. Speed is worked out.",
};

const LOAD_HELP: Record<LoadStyle, string> = {
  bodyweight: "You log kg added on top, or bands that help.",
  external: "You log the weight you hold, like a dumbbell.",
};

const SIDE_HELP = {
  both: "Each set is one entry.",
  per: "Left and right are logged separately.",
};

/** Marks what an edit changed, like E5 in the redesign */
const CHANGED = "#FF7A45";

type Muscles = { primary: Muscle[]; secondary: Muscle[] };

/** Tapping a muscle on the body: off → main → also works → off */
const cycleMuscle = (m: Muscles, muscle: Muscle): Muscles => {
  if (m.primary.includes(muscle))
    return { primary: m.primary.filter(x => x !== muscle), secondary: [...m.secondary, muscle] };
  if (m.secondary.includes(muscle))
    return { ...m, secondary: m.secondary.filter(x => x !== muscle) };
  return { ...m, primary: [...m.primary, muscle] };
};

const sameSet = <T,>(a: readonly T[], b: readonly T[]) =>
  a.length === b.length && a.every(x => b.includes(x));

/**
 * The photo first, since adding one is what an edit is mostly for. A photo saves the moment it's
 * picked, not with Save, so it needs an exercise that already exists.
 */
const PhotoButtons = ({
  exercise,
  image,
  onImage,
  onChanged,
}: {
  exercise: SelectExercise;
  image: string | null;
  onImage: (name: string | null) => void;
  onChanged?: () => void;
}) => (
  <View className="flex-row gap-2.5">
    <RealButton
      variant="neutral"
      icon="image"
      title={image ? "Change photo" : "Add photo"}
      className="flex-1"
      onPress={async () => {
        try {
          const name = await pickExerciseImage({ ...exercise, image });
          if (!name) return;
          onImage(name);
          onChanged?.();
        } catch (e) {
          Alert.alert("Couldn't add the photo", e instanceof Error ? e.message : String(e));
        }
      }}
    />
    {image && (
      <RealButton
        variant="danger"
        icon="trash"
        accessibilityLabel="Remove photo"
        onPress={async () => {
          await removeExerciseImage({ ...exercise, image });
          onImage(null);
          onChanged?.();
        }}
      />
    )}
  </View>
);

/** One raised group: a title, one line of help, then its controls. Edited ones get a dot and Undo. */
const Section = ({
  title,
  help,
  changed,
  onUndo,
  children,
}: {
  title: string;
  help?: string;
  changed?: boolean;
  onUndo?: () => void;
  children: ReactNode;
}) => (
  <View className="gap-2.5 p-4 rounded-2xl bg-[#2a2a29]" style={cardLift}>
    <View className="gap-0.5">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2">
          <P accessibilityRole="header" className="text-[16px]" fontFamily="Rubik-SemiBold">
            {title}
          </P>
          {changed && (
            <View
              accessibilityLabel="Changed"
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: CHANGED }}
            />
          )}
        </View>
        {changed && onUndo && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Undo ${title}`}
            onPress={onUndo}
            hitSlop={8}
          >
            <P className="text-[13px] text-[#a1a1a6]">↺ Undo</P>
          </Pressable>
        )}
      </View>
      {help && <P className="text-[13px] leading-5 text-[#a1a1a6]">{help}</P>}
    </View>
    {children}
  </View>
);

/** A setting in the Settings section: tap to edit it, hold and drag to reorder */
const SettingRow = ({ setting, onPress }: { setting: ExerciseSetting; onPress: () => void }) => (
  <Sortable.Touchable onTap={onPress}>
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${setting.name}, ${settingSummary(setting)}`}
      accessibilityHint="Opens the setting. Hold and drag to reorder"
      className="flex-row items-center gap-3 rounded-[14px] bg-[#3a3a39] px-4 py-3"
    >
      <View className="flex-1 gap-0.5">
        <P className="text-[15px]" fontFamily="Rubik-Medium" numberOfLines={1}>
          {setting.name}
        </P>
        <P className="text-[13px] text-[#a1a1a6]" numberOfLines={2}>
          {settingSummary(setting)}
        </P>
      </View>
      <Icon name="chevron-right" size={18} color="#8e8e93" />
    </View>
  </Sortable.Touchable>
);

/** A muscle pill under the body; tapping it takes the muscle off */
const MusclePill = ({
  muscle,
  color,
  filled,
  onPress,
}: {
  muscle: Muscle;
  color: string;
  filled?: boolean;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={`Remove ${MUSCLE_LABEL[muscle]}`}
    onPress={onPress}
    className="h-7 flex-row items-center gap-1 rounded-full px-3"
    style={{
      backgroundColor: filled ? `${color}33` : "transparent",
      borderWidth: 1,
      borderColor: filled ? "transparent" : `${color}88`,
    }}
  >
    <P className="text-[13px]" fontFamily="Rubik-Medium" style={{ color }}>
      {MUSCLE_LABEL[muscle]}
    </P>
    <P className="text-[12px]" style={{ color }}>
      ×
    </P>
  </Pressable>
);

const EquipmentChoice = ({
  equipment,
  selected,
  onPress,
}: {
  equipment: Equipment;
  selected: boolean;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="radio"
    accessibilityState={{ checked: selected }}
    accessibilityLabel={EQUIPMENT_LABEL[equipment]}
    onPress={onPress}
    className="items-center gap-1 rounded-xl py-2 overflow-hidden"
    style={{ width: "23.5%", backgroundColor: selected ? "#0A84FF" : "#3a3a39" }}
  >
    {selected && <LivingFace radius={12} scale={0.8} />}
    <EquipmentIcon equipment={equipment} size={24} color={selected ? "#fff" : "#E5E5E7"} />
    <P
      className="text-[11px]"
      fontFamily="Rubik-Medium"
      numberOfLines={1}
      style={{ color: selected ? "#fff" : "#E5E5E7" }}
    >
      {EQUIPMENT_LABEL[equipment]}
    </P>
  </Pressable>
);

/** Page 1's photo while creating: a dashed box, or the picked photo with a cross to remove it */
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

export const ExerciseForm = ({
  initial,
  initialName = "",
  onSave,
  onCancel,
  onRemove,
  onPhotoChanged,
  backRef,
}: {
  initial?: SelectExercise;
  initialName?: string;
  onSave: (input: ExerciseInput, image: string | null) => void | Promise<void>;
  onCancel: () => void;
  onRemove?: () => void;
  /** After a photo is added or removed, so the caller reloads the exercises */
  onPhotoChanged?: () => void;
  /** Back steps through the pages first: true when it went back, false on page 1 or editing */
  backRef?: MutableRefObject<(() => boolean) | null>;
}) => {
  // What the form starts from, to tell what an edit changed and to undo it
  const start = useMemo(() => {
    const info = initial ? exerciseInfo(initial) : null;
    return {
      name: initial?.name ?? initialName,
      kind: (initial?.kind as ExerciseKind) ?? "reps",
      perSide: initial?.perSide ?? false,
      loadStyle: (initial?.loadStyle as LoadStyle) ?? "bodyweight",
      pattern: (initial?.pattern as Pattern) ?? null,
      areas: initial ? parseAreas(initial) : ([] as Area[]),
      muscles: info?.muscles ?? { primary: [], secondary: [] },
      gluteParts: info?.gluteParts ?? [],
      // The library's own name (e-z curl bar) shows as its group and is kept if left alone
      equipmentName: info?.equipment ?? null,
      equipment: equipmentGroup(info?.equipment ?? null),
      level: (info?.level as Level | null) ?? null,
      // The exercise's own, else the library's; only saved when changed, so an untouched library
      // exercise keeps following the library
      settings: initial ? exerciseSettings(initial) : ([] as ExerciseSetting[]),
    };
  }, [initial, initialName]);

  const [name, setName] = useState(start.name);
  const [kind, setKind] = useState(start.kind);
  const [perSide, setPerSide] = useState(start.perSide);
  const [loadStyle, setLoadStyle] = useState(start.loadStyle);
  const [pattern, setPattern] = useState<Pattern | null>(start.pattern);
  const [areas, setAreas] = useState<Area[]>(start.areas);
  const [muscles, setMuscles] = useState<Muscles>(start.muscles);
  const [gluteParts, setGluteParts] = useState<GlutePart[]>(start.gluteParts);
  const [equipment, setEquipment] = useState<Equipment | null>(start.equipment);
  const [level, setLevel] = useState<Level | null>(start.level);
  const [image, setImage] = useState(initial?.image ?? null);
  const [settings, setSettings] = useState<ExerciseSetting[]>(start.settings);
  // The setting sheet: the setting being edited, or null while adding one
  const [settingSheet, setSettingSheet] = useState<{ setting: ExerciseSetting | null } | null>(
    null
  );

  const trimmed = name.trim();
  const valid = !!trimmed && !!pattern;
  const editing = !!initial;
  const worksGlutes = muscles.primary.includes("glutes") || muscles.secondary.includes("glutes");

  // Only an edit marks changes; everything on a new exercise is new
  const changed = editing
    ? {
        name: trimmed !== start.name,
        kind: kind !== start.kind,
        perSide: perSide !== start.perSide,
        loadStyle: loadStyle !== start.loadStyle,
        pattern: pattern !== start.pattern,
        areas: !sameSet(areas, start.areas),
        muscles:
          !sameSet(muscles.primary, start.muscles.primary) ||
          !sameSet(muscles.secondary, start.muscles.secondary) ||
          !sameSet(gluteParts, start.gluteParts),
        equipment: equipment !== start.equipment,
        level: level !== start.level,
        settings: JSON.stringify(settings) !== JSON.stringify(start.settings),
      }
    : null;
  const changes = changed ? Object.values(changed).filter(Boolean).length : 0;

  const setMusclesKeepingParts = (next: Muscles) => {
    setMuscles(next);
    // Parts only mean something while the glutes are worked
    if (!next.primary.includes("glutes") && !next.secondary.includes("glutes")) setGluteParts([]);
  };

  const [page, setPage] = useState<FormPage>("name");
  // The name field is focused only when the form first opens empty: a name typed into the
  // picker's search is already there, and Back returning to page 1 needs no keyboard either
  const focusName = useRef(!initial && !initialName.trim());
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

  // A second tap while saving would create the exercise twice, both rows on one photo file
  const saving = useRef(false);
  const save = async () => {
    if (!pattern || saving.current) return;
    saving.current = true;
    // The name field's keyboard would otherwise stay up over the next screen
    Keyboard.dismiss();
    kept.current = true;
    try {
      await onSave(
        {
          name: trimmed,
          kind,
          perSide,
          loadStyle,
          pattern,
          areas,
          muscles,
          gluteParts,
          equipment: equipment === start.equipment ? start.equipmentName : equipment,
          level,
          // Only when there is something to store, so a library exercise keeps the library's
          ...((editing ? changed!.settings : settings.length > 0) && { settings }),
        },
        // An edit's photo already saved when it was picked
        editing ? null : newImage
      );
    } catch (e) {
      // Not saved: the form stays open, and its photo goes again if it closes without a save
      kept.current = false;
      throw e;
    } finally {
      saving.current = false;
    }
  };

  const doneSetting = (next: ExerciseSetting) => {
    setSettings(list =>
      list.some(s => s.id === next.id)
        ? list.map(s => (s.id === next.id ? next : s))
        : [...list, next]
    );
    setSettingSheet(null);
  };
  const removeSetting = async (id: string) => {
    const drop = () => {
      setSettings(list => list.filter(s => s.id !== id));
      setSettingSheet(null);
    };
    if (!editing || !(await hasLoggedSets(initial.id))) return drop();
    Alert.alert("Remove this setting?", "Old sets keep their values but won't show them.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: drop },
    ]);
  };

  const preview = {
    ...(initial ?? ({ id: "", archived: false } as SelectExercise)),
    name: trimmed,
    pattern: pattern ?? "",
    image: editing ? image : newImage,
  };

  const canNext = canGoOn(page, { name, pattern });
  const tabs = changed ? changedPages(changed) : null;
  const step = PAGES.indexOf(page) + 1;

  const namePage = (
    <>
      {initial ? (
        <>
          <View className="overflow-hidden rounded-2xl">
            <Picture exercise={preview} shape="square" />
          </View>
          <PhotoButtons
            exercise={initial}
            image={image}
            onImage={setImage}
            onChanged={onPhotoChanged}
          />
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
      <Section
        title="Movement pattern"
        help="Groups it in your library. Pick the closest one."
        changed={changed?.pattern}
        onUndo={() => setPattern(start.pattern)}
      >
        <ChoiceChips options={optionsOf(PATTERN_LABEL)} value={pattern} onChange={setPattern} />
      </Section>
    </>
  );
  const loggingPage = (
    <>
      <Section
        title="Logged as"
        help={KIND_HELP[kind]}
        changed={changed?.kind}
        onUndo={() => setKind(start.kind)}
      >
        <SlidingTabs
          options={optionsOf(KIND_SHORT)}
          value={kind}
          onChange={setKind}
        />
      </Section>
      <Section
        title="Sides"
        help={perSide ? SIDE_HELP.per : SIDE_HELP.both}
        changed={changed?.perSide}
        onUndo={() => setPerSide(start.perSide)}
      >
        <SlidingTabs
          options={[
            { value: "both", label: "Both together" },
            { value: "per", label: "Per side" },
          ]}
          value={perSide ? "per" : "both"}
          onChange={v => setPerSide(v === "per")}
        />
      </Section>
      <Section
        title="Load"
        help={LOAD_HELP[loadStyle]}
        changed={changed?.loadStyle}
        onUndo={() => setLoadStyle(start.loadStyle)}
      >
        <SlidingTabs
          options={[
            { value: "bodyweight", label: "Bodyweight" },
            { value: "external", label: "Weight held" },
          ]}
          value={loadStyle}
          onChange={setLoadStyle}
        />
      </Section>
      <Section
        title="Settings"
        help="Something else you change to make it harder, like a belt notch or a box height. Up to 2."
        changed={changed?.settings}
        onUndo={() => setSettings(start.settings)}
      >
        {settings.length > 0 && (
          <Sortable.Grid
            columns={1}
            rowGap={8}
            data={settings}
            keyExtractor={s => s.id}
            onDragEnd={({ data }) => setSettings(data)}
            renderItem={({ item }) => (
              <SettingRow setting={item} onPress={() => setSettingSheet({ setting: item })} />
            )}
          />
        )}
        {settings.length < MAX_SETTINGS && (
          <RealButton
            variant="neutral"
            size="pill"
            icon="add"
            title="Add a setting"
            onPress={() => setSettingSheet({ setting: null })}
          />
        )}
      </Section>
    </>
  );
  const musclesPage = (
    <>
      <Section
        title="Muscles"
        help="Tap a muscle once for main, again for also works, a third time to clear."
        changed={changed?.muscles}
        onUndo={() => {
          setMuscles(start.muscles);
          setGluteParts(start.gluteParts);
        }}
      >
        <BodyMap
          selected={muscles.primary}
          secondary={muscles.secondary}
          onToggle={m => setMusclesKeepingParts(cycleMuscle(muscles, m))}
          scale={1.25}
        />
        {muscles.primary.length > 0 && (
          <View className="flex-row flex-wrap gap-1.5">
            {muscles.primary.map(m => (
              <MusclePill
                key={m}
                muscle={m}
                color={MAIN_COLOR}
                filled
                onPress={() =>
                  setMusclesKeepingParts({
                    ...muscles,
                    primary: muscles.primary.filter(x => x !== m),
                  })
                }
              />
            ))}
          </View>
        )}
        {muscles.secondary.length > 0 && (
          <View className="flex-row flex-wrap gap-1.5">
            {muscles.secondary.map(m => (
              <MusclePill
                key={m}
                muscle={m}
                color={ALSO_COLOR}
                onPress={() =>
                  setMusclesKeepingParts({
                    ...muscles,
                    secondary: muscles.secondary.filter(x => x !== m),
                  })
                }
              />
            ))}
          </View>
        )}
        {worksGlutes && (
          <View className="gap-1.5">
            <P className="text-[13px] text-[#a1a1a6]">Which part of the glutes?</P>
            <MultiChips
              options={GLUTE_PARTS.map(p => ({ value: p, label: GLUTE_PART_LABEL[p] }))}
              values={gluteParts}
              onChange={setGluteParts}
            />
          </View>
        )}
      </Section>
      <Section
        title="Equipment"
        changed={changed?.equipment}
        onUndo={() => setEquipment(start.equipment)}
      >
        <View className="flex-row flex-wrap justify-between gap-y-2">
          {EQUIPMENT.map(e => (
            <EquipmentChoice
              key={e}
              equipment={e}
              selected={equipment === e}
              // Tapping the picked one clears it
              onPress={() => setEquipment(equipment === e ? null : e)}
            />
          ))}
        </View>
      </Section>
      <Section title="Level" changed={changed?.level} onUndo={() => setLevel(start.level)}>
        <ChoiceChips
          options={LEVELS.map(l => ({ value: l, label: LEVEL_LABEL[l] }))}
          value={level}
          onChange={l => setLevel(level === l ? null : l)}
        />
      </Section>
      <Section
        title="Stressed areas"
        help="Joints it loads hard. Pick any that apply, or none."
        changed={changed?.areas}
        onUndo={() => setAreas(start.areas)}
      >
        <MultiChips options={optionsOf(AREA_LABEL)} values={areas} onChange={setAreas} />
      </Section>
    </>
  );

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
              <RealButton
                variant="danger"
                icon="trash"
                accessibilityLabel="Remove exercise"
                onPress={onRemove}
              />
            )}
            <RealButton variant="neutral" title="Cancel" onPress={onCancel} className="flex-1" />
            <RealButton
              title={
                changes ? `Save ${changes} ${changes === 1 ? "change" : "changes"}` : "No changes"
              }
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
      {settingSheet && (
        <SettingSheet
          setting={settingSheet.setting}
          onDone={doneSetting}
          onRemove={
            settingSheet.setting ? () => removeSetting(settingSheet.setting!.id) : undefined
          }
          onClose={() => setSettingSheet(null)}
        />
      )}
    </View>
  );
};
