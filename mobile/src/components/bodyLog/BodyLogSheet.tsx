import React, { useState } from "react";
import { TextInput, View } from "react-native";
import { deleteBodyLog, saveBodyLog, saveUnwell, type LoggedBody } from "../../db/bodyLog";
import {
  CAUSES,
  CAUSE_LABEL,
  LASTED,
  LASTED_LABEL,
  switchKind,
  type BodyLogKind,
  type BodyLogStatus,
  type Cause,
  type Lasted,
} from "../../workout/bodyLog";
import { ymd } from "../../workout/guardrails/history";
import { DEFAULT_INTENSITY, type MassageType } from "../../workout/massage";
import { withScore, type PainEntry } from "../../workout/pain";
import { togglePainSpot } from "../../workout/setTags";
import { inputTextStyle } from "../calendar/addSheet/ColorSwatches";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { SlidingTabs } from "../ui/SlidingTabs";
import { PainPicker } from "../workout/PainPicker";
import { Chips } from "./Chips";
import { MassageForm } from "./MassageForm";
import { UNWELL_TEAL, UnwellForm, useUnwellDraft } from "./UnwellForm";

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
  /** The tab a new log opens on */
  initialKind?: BodyLogKind;
  onClose: () => void;
  onSaved?: () => void;
}) => {
  const log = editing?.log;
  const [kind, setKind] = useState<BodyLogKind>((log?.kind as BodyLogKind) ?? initialKind);
  const [spots, setSpots] = useState<PainEntry[]>(editing?.spots ?? []);
  const [cause, setCause] = useState<Cause | null>((log?.cause as Cause | null) ?? null);
  const [note, setNote] = useState(log?.note ?? "");
  // A log on a past day usually isn't there any more; one on today (or ahead) usually is
  const [status, setStatus] = useState<BodyLogStatus>(
    (log?.status as BodyLogStatus) ?? (date < ymd(new Date()) ? "gone" : "ongoing")
  );
  const [lasted, setLasted] = useState<Lasted | null>((log?.lasted as Lasted | null) ?? null);
  const [massageType, setMassageType] = useState<MassageType | null>(
    (log?.massageType as MassageType | null) ?? null
  );
  const [intensity, setIntensity] = useState(log?.intensity ?? DEFAULT_INTENSITY);
  const unwell = useUnwellDraft(log?.kind === "unwell" ? log : undefined);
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
        date: log?.date ?? date,
        kind,
        spots,
        cause,
        note,
        status,
        lasted,
        massageType,
        intensity,
      },
      log?.id
    );
    onSaved?.();
    onClose();
  };

  return (
    <Sheet visible onClose={onClose}>
      <P className="text-xl" fontFamily="Rubik-SemiBold">
        {massage ? "How was the massage?" : "What did you feel?"}
      </P>
      <SlidingTabs
        options={[
          { value: "pain", label: "Pain", icon: "pain" },
          { value: "off", label: "Feels off", icon: "off" },
          { value: "massage", label: "Massage", icon: "massage" },
          { value: "unwell", label: "Unwell", icon: "unwell" },
        ]}
        value={kind}
        onChange={k => {
          setKind(k);
          setSpots(s => switchKind(s, k));
        }}
      />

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
        </>
      )}

      {isUnwell ? (
        <RealButton title="Save" color={UNWELL_TEAL} disabled={!unwell.input} onPress={save} />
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
