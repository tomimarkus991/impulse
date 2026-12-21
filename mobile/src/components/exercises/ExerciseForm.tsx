import React, { ReactNode, useMemo, useState } from "react";
import { Alert, Keyboard, Pressable, View } from "react-native";
import { exerciseInfo } from "../../db/exerciseInfo";
import { pickExerciseImage, removeExerciseImage } from "../../db/exerciseImages";
import type { ExerciseInput } from "../../db/exercises";
import { parseAreas } from "../../db/exercises";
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
  AREA_LABEL,
  GLUTE_PART_LABEL,
  KIND_SHORT,
  MUSCLE_LABEL,
  PATTERN_LABEL,
} from "../../workout/labels";
import { P } from "../P";
import { ChoiceChips, MultiChips, optionsOf } from "../ui/Chips";
import { Field } from "../ui/Field";
import { cardLift, RealButton } from "../ui/RealButton";
import { SlidingTabs } from "../ui/SlidingTabs";
import { ALSO_COLOR, BodyMap, MAIN_COLOR } from "./BodyMap";
import { EquipmentIcon } from "./EquipmentIcon";
import { EQUIPMENT_LABEL, LEVEL_LABEL } from "./ExerciseFilterPanel";
import { Picture } from "./ExercisePicture";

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
    className="items-center gap-1 rounded-xl py-2"
    style={{ width: "23.5%", backgroundColor: selected ? "#0A84FF" : "#3a3a39" }}
  >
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

export const ExerciseForm = ({
  initial,
  initialName = "",
  onSave,
  onCancel,
  onRemove,
  onPhotoChanged,
}: {
  initial?: SelectExercise;
  initialName?: string;
  onSave: (input: ExerciseInput) => void;
  onCancel: () => void;
  onRemove?: () => void;
  /** After a photo is added or removed, so the caller reloads the exercises */
  onPhotoChanged?: () => void;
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
      }
    : null;
  const changes = changed ? Object.values(changed).filter(Boolean).length : 0;

  const setMusclesKeepingParts = (next: Muscles) => {
    setMuscles(next);
    // Parts only mean something while the glutes are worked
    if (!next.primary.includes("glutes") && !next.secondary.includes("glutes")) setGluteParts([]);
  };

  const preview = {
    ...(initial ?? ({ id: "", archived: false } as SelectExercise)),
    name: trimmed,
    pattern: pattern ?? "",
    image,
  };
  const meta = [
    pattern && PATTERN_LABEL[pattern],
    KIND_SHORT[kind],
    loadStyle === "external" ? "Weighted" : "Bodyweight",
    perSide && "Per side",
  ].filter(Boolean);

  return (
    <View className="gap-4 pb-2">
      <P className="text-2xl" fontFamily="Rubik-SemiBold">
        {editing ? "Edit exercise" : "New exercise"}
      </P>

      {/* The card as it will look in the library, filling in as you choose */}
      <View className="overflow-hidden rounded-2xl bg-[#262625]" style={cardLift}>
        <Picture exercise={preview} shape={editing ? "square" : "card"} />
        <View className="gap-0.5 px-3 py-2.5">
          <P className="text-[16px]" fontFamily="Rubik-SemiBold" numberOfLines={1}>
            {trimmed || "Name it below"}
          </P>
          <P className="text-[12px] text-[#8e8e93]" numberOfLines={1}>
            {meta.join(" · ")}
          </P>
        </View>
      </View>
      {initial && (
        <PhotoButtons
          exercise={initial}
          image={image}
          onImage={setImage}
          onChanged={onPhotoChanged}
        />
      )}

      <Field
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder="e.g. Ring dip"
        autoFocus={!initial}
      />

      <Section
        title="How you log it"
        help={KIND_HELP[kind]}
        changed={changed?.kind}
        onUndo={() => setKind(start.kind)}
      >
        <SlidingTabs
          tone="primary"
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
          tone="primary"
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
          tone="primary"
          options={[
            { value: "bodyweight", label: "Bodyweight" },
            { value: "external", label: "Weight held" },
          ]}
          value={loadStyle}
          onChange={setLoadStyle}
        />
      </Section>

      <Section
        title="Movement pattern"
        help="Groups it in your library. Pick the closest one."
        changed={changed?.pattern}
        onUndo={() => setPattern(start.pattern)}
      >
        <ChoiceChips options={optionsOf(PATTERN_LABEL)} value={pattern} onChange={setPattern} />
      </Section>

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

      <View className="flex-row gap-2.5 pt-1">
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
            !editing
              ? "Save"
              : changes
                ? `Save ${changes} ${changes === 1 ? "change" : "changes"}`
                : "No changes"
          }
          className="flex-1"
          disabled={!valid || (editing && changes === 0)}
          onPress={() => {
            if (!pattern) return;
            // The name field's keyboard would otherwise stay up over the next screen
            Keyboard.dismiss();
            onSave({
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
            });
          }}
        />
      </View>
    </View>
  );
};
