import { addDays, differenceInCalendarDays, max, min } from "date-fns";
import React, { useState } from "react";
import { TextInput, View } from "react-native";
import { deleteBodyLog, saveBodyLog, saveUnwell, type LoggedBody } from "../../db/bodyLog";
import {
  CAUSES,
  CAUSE_LABEL,
  LASTED,
  LASTED_LABEL,
  bodyLogTitle,
  type BodyLogKind,
  type BodyLogStatus,
  type Cause,
  type Lasted,
} from "../../workout/bodyLog";
import { fromYmd, ymd } from "../../workout/guardrails/history";
import { DEFAULT_INTENSITY, type MassageType } from "../../workout/massage";
import { withScore, type PainEntry } from "../../workout/pain";
import { togglePainSpot } from "../../workout/setTags";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { EndsRow } from "../calendar/EndsRow";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { useEndPick } from "../../hooks/EndPickContext";
import { SlidingTabs } from "../ui/SlidingTabs";
import { PainPicker } from "../workout/PainPicker";
import { Chips } from "./Chips";
import { MassageForm } from "./MassageForm";
import { UNWELL_TEAL, UnwellForm, unwellMissing, useUnwellDraft } from "./UnwellForm";

const Label = ({ children }: { children: string }) => (
  <P className="text-[13px] uppercase tracking-wider text-[#a1a1a6]">{children}</P>
);

/**
 * Pain or a "feels off" spot outside a workout: where, what caused it, and whether it is still
 * there; a massage: where, its type and intensity; or feeling unwell: since when, how bad and
 * whether it is still there, with no spot. `editing` opens an existing log, with a Delete under
 * Save.
 */
export const BodyLogSheet = ({
  date,
  editing,
  initialKind = "pain",
  onClose,
  onSaved,
}: {
  date: string;
  editing?: LoggedBody;
  /** What a new log is; an edited log keeps its own kind */
  initialKind?: BodyLogKind;
  onClose: () => void;
  onSaved?: () => void;
}) => {
  const log = editing?.log;
  const endPick = useEndPick();
  const kind = (log?.kind as BodyLogKind | undefined) ?? initialKind;
  const [spots, setSpots] = useState<PainEntry[]>(editing?.spots ?? []);
  const [cause, setCause] = useState<Cause | null>((log?.cause as Cause | null) ?? null);
  const [note, setNote] = useState(log?.note ?? "");
  // A log on a past day usually isn't there any more; one on today (or ahead) usually is
  const [status, setStatus] = useState<BodyLogStatus>(
    (log?.status as BodyLogStatus) ?? (date < ymd(new Date()) ? "gone" : "ongoing")
  );
  const [lasted, setLasted] = useState<Lasted | null>((log?.lasted as Lasted | null) ?? null);
  const start = log?.date ?? date;
  // The last day it hurt. A pain log keeps the day it went (the day after); one without it yet
  // starts at its second day after, since Days is two or more, but not past today
  const [ended, setEnded] = useState(() =>
    log?.goneOn
      ? ymd(max([addDays(fromYmd(log.goneOn), -1), fromYmd(start)]))
      : ymd(min([addDays(fromYmd(start), 2), new Date()]))
  );
  const [massageType, setMassageType] = useState<MassageType | null>(
    (log?.massageType as MassageType | null) ?? null
  );
  const [intensity, setIntensity] = useState(log?.intensity ?? DEFAULT_INTENSITY);
  // A new log counts Since back from the picked day; an edited one from today, as before
  const unwell = useUnwellDraft(log?.kind === "unwell" ? log : undefined, log ? undefined : date);
  const off = kind === "off";
  const massage = kind === "massage";
  const isUnwell = kind === "unwell";

  const save = () => {
    if (isUnwell) {
      if (!unwell.input) return;
      // A new one goes into the Unwell log still ongoing, as from a skipped set
      if (log) saveBodyLog({ ...unwell.input, kind, spots: [], cause: null, note, lasted }, log.id);
      else saveUnwell(unwell.input);
      onSaved?.();
      onClose();
      return;
    }
    saveBodyLog(
      {
        date: start,
        kind,
        spots,
        cause,
        note,
        status,
        lasted,
        // Only an end the row showed; without the month to pick on, editing keeps the saved one
        goneOn: lasted === "days" && endPick ? ymd(addDays(fromYmd(ended), 1)) : null,
        massageType,
        intensity,
      },
      log?.id
    );
    onSaved?.();
    onClose();
  };

  return (
    // Steps aside while Ended's day is tapped on the month
    <Sheet visible={!endPick?.pick} onClose={onClose}>
      <P className="text-xl" fontFamily="Rubik-SemiBold" accessibilityRole="header">
        {bodyLogTitle(kind, start, new Date())}
      </P>

      {isUnwell ? (
        <UnwellForm draft={unwell} />
      ) : massage ? (
        <MassageForm
          spots={spots}
          onSpots={setSpots}
          type={massageType}
          onType={setMassageType}
          intensity={intensity}
          onIntensity={setIntensity}
        />
      ) : (
        <>
          <View className="gap-2">
            <Label>Where</Label>
            <PainPicker
              spots={spots}
              scores={!off}
              hint={off ? "Tap where it feels off" : undefined}
              noScoreLabel="no score"
              onPick={spot =>
                setSpots(p => {
                  const next = togglePainSpot({ tags: ["pain"], pain: p }, spot).pain;
                  // Feels off has no score; a new spot would start at 3
                  return off ? next.map(s => ({ ...s, score: 0 })) : next;
                })
              }
              onScore={(spot, n) => setSpots(p => withScore(p, spot, n))}
            />
          </View>

          <View className="gap-2">
            <Label>What happened?</Label>
            <Chips options={CAUSES} labels={CAUSE_LABEL} value={cause} onChange={setCause} />
            <TextInput
              accessibilityLabel="Note"
              placeholder="Note (optional)"
              placeholderTextColor="#8e8e93"
              cursorColor="#fff"
              value={note}
              onChangeText={setNote}
              className="h-[52px] rounded-[14px] px-4 text-[17px] text-white bg-[#2c2c2b]"
              style={[inputTextStyle, { fontFamily: "Rubik-Regular" }]}
            />
          </View>

          <View className="gap-2">
            <Label>Is it still there?</Label>
            <SlidingTabs
              options={[
                { value: "ongoing", label: "Still there" },
                { value: "gone", label: "Gone" },
              ]}
              value={status}
              onChange={setStatus}
            />
          </View>
          {status === "gone" && (
            <View className="gap-2">
              <Label>How long did it last?</Label>
              <Chips options={LASTED} labels={LASTED_LABEL} value={lasted} onChange={setLasted} />
            </View>
          )}
          {status === "gone" && lasted === "days" && endPick && (
            <EndsRow
              label="Ended"
              start={fromYmd(start)}
              days={differenceInCalendarDays(fromYmd(ended), fromYmd(start)) + 1}
              onChange={days => setEnded(ymd(addDays(fromYmd(start), days - 1)))}
              mark={{ kind: "plaster" }}
              maxDays={Infinity}
              maxDate={new Date()}
            />
          )}
        </>
      )}

      {isUnwell ? (
        <RealButton
          title={unwellMissing(unwell) ?? "Save"}
          color={UNWELL_TEAL}
          disabled={!unwell.input}
          onPress={save}
        />
      ) : massage ? (
        <RealButton title="Save massage" disabled={spots.length === 0} onPress={save} />
      ) : (
        <RealButton variant="success" title="Save" disabled={spots.length === 0} onPress={save} />
      )}
      {log && (
        <RealButton
          variant="danger"
          title="Delete"
          onPress={() => {
            deleteBodyLog(log.id);
            onClose();
          }}
        />
      )}
    </Sheet>
  );
};
