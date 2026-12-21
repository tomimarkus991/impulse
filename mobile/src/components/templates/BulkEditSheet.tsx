import * as Haptics from "expo-haptics";
import React, { useMemo, useRef, useState } from "react";
import { View } from "react-native";
import type { ExerciseKind, SelectTemplateItem } from "../../db/types";
import {
  type BulkFields,
  type BulkTargets,
  capNote,
  cappedSets,
  type Maybe,
  MIXED,
  shared,
  stepBulkRest,
  stepBulkTargets,
  takesKgShift,
  takesRest,
  targetUnit,
} from "../../workout/bulkEdit";
import { formatRest, MAX_TARGET } from "../../workout/formatTarget";
import { KG_MAX, KG_STEP } from "../../workout/plates";
import { goalOf, GOALS, type Goal } from "../../workout/repGoal";
import { DEFAULT_REST_SEC } from "../../workout/restInput";
import { SETS_MAX, type TargetField } from "../../workout/targetStep";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { RestPicker } from "../ui/RestPicker";
import { Sheet } from "../ui/Sheet";
import { KgStepChips } from "./KgPicker";
import { RepGoalTiles } from "./RepGoalTiles";
import { CardSection, MaxChip, StepRow } from "./TemplateItemCard";

/** How far one − / + moves a target, per kind (as on the card) */
const TARGET_STEP: Record<ExerciseKind, number> = { reps: 1, time: 5, duration: 1, distance: 1 };
const NOTE = "text-[13px] text-[#a1a1a6]";

const exercises = (n: number) => `${n} ${n === 1 ? "exercise" : "exercises"}`;

const kgText = (delta: number) =>
  delta === 0 ? "No change" : `${delta > 0 ? "+" : "−"}${Math.abs(delta)} kg`;

/**
 * The "Edit N exercises" form. Each field starts at the value the selection shares, or Mixed;
 * only touched fields are handed to `onApply`. `pending` holds the apply while anything is
 * touched, so closing the sheet saves too.
 */
const BulkEditForm = ({
  items,
  kindOf,
  nameOf,
  kgMaxOf,
  onApply,
  pending,
  noKg = false,
}: {
  items: SelectTemplateItem[];
  kindOf: (item: SelectTemplateItem) => ExerciseKind;
  nameOf: (item: SelectTemplateItem) => string;
  /** The most kg the exercise takes (bodyweight or weighted) */
  kgMaxOf: (item: SelectTemplateItem) => number;
  onApply: (fields: BulkFields) => void;
  pending: React.MutableRefObject<(() => void) | null>;
  /** A group plans no kg (kg stays per routine), so its form leaves the Kg section out */
  noKg?: boolean;
}) => {
  const kinds = items.map(kindOf);
  const unit = targetUnit(kinds);
  const values = useMemo(
    () => ({
      sets: items.map(i => i.sets),
      min: items.map(i => i.targetMin),
      max: items.map(i => i.targetMax),
    }),
    [items]
  );
  const [targets, setTargets] = useState<BulkTargets>(() => ({
    sets: shared(values.sets),
    min: shared(values.min),
    max: shared(values.max),
  }));
  const [touched, setTouched] = useState<Set<TargetField>>(new Set());
  /** Max as it was before the MAX chip turned on, so turning it off gives that back */
  const [beforeMax, setBeforeMax] = useState<{ max: Maybe<number | null>; touched: boolean }>();

  // Reps pick a rep goal, seconds a hold goal
  const goalKind = unit === "reps" ? "reps" : unit === "seconds" ? "time" : null;
  const reps = goalKind != null;
  const mixedRange = targets.min === MIXED || targets.max === MIXED;
  const goal =
    targets.min === MIXED || targets.max === MIXED
      ? "custom"
      : goalOf(targets.min, targets.max, goalKind ?? "reps");
  // Open for a shared range that fits no goal; a mixed one starts closed behind the tiles
  const [customOpen, setCustomOpen] = useState(() => !mixedRange && goal === "custom");
  const pick = (g: Goal) => {
    setTargets(t => ({ ...t, min: GOALS[g].min, max: GOALS[g].max }));
    setTouched(t => new Set(t).add("min").add("max"));
    // A goal replaces whatever MAX had, so the chip has nothing to give back
    setBeforeMax(undefined);
  };

  const resting = items.filter((i, n) => takesRest(i.section, kinds[n]));
  const noRest = items.length - resting.length;
  const restValues = resting.map(i => i.restSec);
  const [rest, setRest] = useState<Maybe<number | null>>(() => shared(restValues));
  const [restTouched, setRestTouched] = useState(false);

  const kgCount = items.filter((i, n) => takesKgShift(i, kinds[n])).length;
  const [kgDelta, setKgDelta] = useState(0);
  const [kgStep, setKgStep] = useState<number>(KG_STEP);
  // Sets an increase holds at the cap, named so a set that doesn't move isn't a surprise
  const capNotes = items.flatMap((i, n) => {
    if (!takesKgShift(i, kinds[n])) return [];
    const sets = cappedSets(i, kgDelta, kgMaxOf(i));
    return sets.length ? [capNote(nameOf(i), sets, i.sets, kgMaxOf(i))] : [];
  });

  const tick = () => Haptics.selectionAsync().catch(() => {});
  const step = (field: TargetField, dir: 1 | -1) => {
    const next = stepBulkTargets(targets, touched, values, field, dir, TARGET_STEP[kinds[0]]);
    if (
      next.shown.sets === targets.sets &&
      next.shown.min === targets.min &&
      next.shown.max === targets.max &&
      targets[field] !== MIXED
    )
      return;
    tick();
    setTargets(next.shown);
    setTouched(next.touched);
  };

  const tone = (field: TargetField) =>
    touched.has(field) ? "touched" : targets[field] === MIXED ? "mixed" : undefined;
  const text = (v: Maybe<number | null>) =>
    v === MIXED ? "Mixed" : v == null ? "–" : v === MAX_TARGET ? "MAX" : String(v);
  const label = (bound: string) => (unit ? `${bound} ${unit}` : bound);
  const hasMax = unit === "reps" || unit === "seconds";
  const isMax = targets.max === MAX_TARGET;
  const numeric = (v: Maybe<number | null>) => (v === MIXED ? 1 : v);

  const anything = touched.size > 0 || restTouched || kgDelta !== 0;
  const apply = () => {
    const fields: BulkFields = {};
    if (touched.has("sets") && targets.sets !== MIXED) fields.sets = targets.sets;
    if (unit && touched.has("min") && targets.min !== MIXED) fields.targetMin = targets.min;
    if (unit && touched.has("max") && targets.max !== MIXED) fields.targetMax = targets.max;
    if (restTouched && rest !== MIXED) fields.restSec = rest;
    if (kgDelta) fields.kgDelta = kgDelta;
    onApply(fields);
  };
  pending.current = anything ? apply : null;

  const minV = numeric(targets.min);
  const maxV = numeric(targets.max);
  const setsV = numeric(targets.sets) ?? 1;

  const rangeRows = (
    <>
      <StepRow
        label={label("Min")}
        text={text(targets.min)}
        empty={targets.min == null}
        tone={unit ? tone("min") : "mixed"}
        onStep={dir => step("min", dir)}
        canLess={!!unit && minV != null}
        canMore={!!unit && (minV == null || minV < MAX_TARGET - 1)}
        right={hasMax ? null : undefined}
      />
      <StepRow
        label={label("Max")}
        // On, the blue MAX chip says it: the number slot stays blank instead of a second MAX
        text={isMax ? "" : text(targets.max)}
        empty={targets.max == null}
        tone={unit ? tone("max") : "mixed"}
        onStep={dir => step("max", dir)}
        canLess={!!unit && !isMax && maxV != null}
        canMore={!!unit && !isMax && (maxV == null || maxV < MAX_TARGET - 1)}
        right={
          hasMax ? (
            <MaxChip
              on={isMax}
              onPress={() => {
                if (!isMax) {
                  setBeforeMax({ max: targets.max, touched: touched.has("max") });
                  setTargets(t => ({ ...t, max: MAX_TARGET }));
                  setTouched(t => new Set(t).add("max"));
                } else if (beforeMax) {
                  // Off again: Max goes back to how it was (Mixed / the shared value, untouched)
                  setTargets(t => ({ ...t, max: beforeMax.max }));
                  setTouched(t => {
                    const next = new Set(t);
                    if (!beforeMax.touched) next.delete("max");
                    return next;
                  });
                  setBeforeMax(undefined);
                } else {
                  // Every item already had MAX: turning it off clears their Max
                  setTargets(t => ({ ...t, max: null }));
                  setTouched(t => new Set(t).add("max"));
                }
              }}
            />
          ) : undefined
        }
      />
    </>
  );

  return (
    <View className="gap-4">
      <View className="gap-1">
        <P className="text-xl" fontFamily="Rubik-SemiBold">
          Edit {exercises(items.length)}
        </P>
        <P className="text-[15px] text-[#a1a1a6]">
          Only what you change is applied. The rest stays as it is.
        </P>
      </View>

      {/* Reps: Sets on its own, then the goal tiles with min / max behind "Custom range" */}
      <CardSection title={reps ? "Sets" : unit ? `Sets & ${unit}` : "Sets & reps"}>
        <StepRow
          label="Sets"
          text={text(targets.sets)}
          empty={false}
          tone={tone("sets")}
          onStep={dir => step("sets", dir)}
          canLess={targets.sets === MIXED || targets.sets > 1}
          canMore={targets.sets === MIXED || setsV < SETS_MAX}
          right={hasMax ? null : undefined}
        />
        {!reps && rangeRows}
        {!unit && (
          <P className={NOTE}>
            {kinds.includes("distance")
              ? "Runs keep their km targets, so min and max stay as they are."
              : "These exercises count in different units, so min and max stay as they are."}
          </P>
        )}
      </CardSection>

      {reps && (
        <CardSection title="What are you training?">
          <RepGoalTiles
            kind={goalKind ?? "reps"}
            selected={goal === "custom" ? null : goal}
            onPick={pick}
            customOpen={customOpen}
            onToggleCustom={() => setCustomOpen(o => !o)}
          />
          {customOpen && rangeRows}
        </CardSection>
      )}

      <CardSection title="Rest between sets">
        <StepRow
          label="Rest"
          text={rest === MIXED ? "Mixed" : rest == null ? "None" : formatRest(rest)}
          empty={rest == null}
          tone={restTouched ? "touched" : rest === MIXED ? "mixed" : undefined}
          width={72}
          onStep={dir => {
            tick();
            setRest(stepBulkRest(rest, restValues, dir));
            setRestTouched(true);
          }}
          canLess={resting.length > 0 && rest !== null}
          canMore={resting.length > 0}
        />
        {noRest > 0 && (
          <P className={NOTE}>
            {noRest === items.length
              ? "Warm-ups and runs have no rest."
              : `Warm-ups and runs have no rest: ${exercises(noRest)} keep none.`}
          </P>
        )}
      </CardSection>

      {!noKg && (
        <CardSection title="Kg">
          <StepRow
            label="Change kg by"
            text={kgText(kgDelta)}
            empty={kgDelta === 0}
            // "No change" is a grey placeholder in the smaller Mixed size, so it fits the slot
            tone={kgDelta ? "touched" : "mixed"}
            width={92}
            onStep={dir => {
              tick();
              setKgDelta(d => Math.round((d + dir * kgStep) * 100) / 100);
            }}
            canLess={kgCount > 0 && kgDelta > -KG_MAX.external}
            canMore={kgCount > 0 && kgDelta < KG_MAX.external}
          />
          <KgStepChips value={kgStep} onChange={setKgStep} />
          <P className={NOTE}>
            {kgCount === items.length
              ? "Changes every set's kg; an exercise without kg starts from 0."
              : `Changes every set's kg; band-only sets stay as they are: ${kgCount} of ${items.length} change.`}
          </P>
          {capNotes.length > 0 && (
            <P className={NOTE} style={{ color: "#FFD60A" }}>
              {capNotes.slice(0, 3).join(". ")}
              {capNotes.length > 3 ? `, and ${capNotes.length - 3} more.` : "."}
            </P>
          )}
        </CardSection>
      )}

      <RealButton
        variant="success"
        icon="check"
        title={`Apply to ${exercises(items.length)}`}
        disabled={!anything}
        onPress={apply}
      />
    </View>
  );
};

/** "Edit N exercises": a fresh form each time it opens. Closing it applies what was changed. */
export const BulkEditSheet = ({
  visible,
  openCount,
  items,
  kindOf,
  nameOf,
  kgMaxOf,
  onClose,
  onApply,
  noKg,
}: {
  visible: boolean;
  /** Bumped on every open, so the form starts over from the selection */
  openCount: number;
  items: SelectTemplateItem[];
  kindOf: (item: SelectTemplateItem) => ExerciseKind;
  nameOf: (item: SelectTemplateItem) => string;
  kgMaxOf: (item: SelectTemplateItem) => number;
  onClose: () => void;
  onApply: (fields: BulkFields) => void;
  /** Leave out the Kg section (a group's rows) */
  noKg?: boolean;
}) => {
  const pending = useRef<(() => void) | null>(null);
  const close = () => {
    const apply = pending.current;
    pending.current = null;
    // Applying closes the sheet too (with Undo)
    if (apply) apply();
    else onClose();
  };
  return (
    <Sheet visible={visible} onClose={close}>
      {items.length > 0 && (
        <BulkEditForm
          key={openCount}
          items={items}
          kindOf={kindOf}
          nameOf={nameOf}
          kgMaxOf={kgMaxOf}
          noKg={noKg}
          onApply={fields => {
            pending.current = null;
            onApply(fields);
          }}
          pending={pending}
        />
      )}
    </Sheet>
  );
};

/** "Rest for all exercises": the rest wheels, applied to every item but warm-ups and runs. */
export const RestForAllSheet = ({
  visible,
  openCount,
  items,
  kindOf,
  onClose,
  onApply,
}: {
  visible: boolean;
  openCount: number;
  items: SelectTemplateItem[];
  kindOf: (item: SelectTemplateItem) => ExerciseKind;
  onClose: () => void;
  onApply: (restSec: number | null) => void;
}) => {
  const resting = items.filter(i => takesRest(i.section, kindOf(i)));
  const now = shared(resting.map(i => i.restSec));
  return (
    <Sheet visible={visible} onClose={onClose}>
      <RestForAllForm
        key={openCount}
        count={resting.length}
        start={now === MIXED ? DEFAULT_REST_SEC : now}
        mixed={now === MIXED}
        onApply={onApply}
      />
    </Sheet>
  );
};

const RestForAllForm = ({
  count,
  start,
  mixed,
  onApply,
}: {
  count: number;
  start: number | null;
  mixed: boolean;
  onApply: (restSec: number | null) => void;
}) => {
  const [rest, setRest] = useState(start);
  return (
    <View className="gap-4">
      <View className="gap-1">
        <P className="text-xl" fontFamily="Rubik-SemiBold">
          Rest for all exercises
        </P>
        <P className="text-[15px] text-[#a1a1a6]">
          {mixed ? "Their rest differs now. " : ""}Warm-ups and runs have no rest and stay as they
          are.
        </P>
      </View>
      <P className="text-[13px] text-[#6b6b70] text-center">0:00 for none</P>
      <RestPicker value={start} onChange={setRest} />
      <RealButton
        variant="success"
        icon="check"
        title={`Apply to ${exercises(count)}`}
        disabled={count === 0}
        onPress={() => onApply(rest)}
      />
    </View>
  );
};
