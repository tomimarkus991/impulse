import React, { useState } from "react";
import { View } from "react-native";
import { formatPace, runDraft, speedKmh } from "../../workout/run";
import type { SetDraft } from "../../workout/types";
import { P } from "../P";
import { Field, toNumber } from "../ui/Field";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

const text = (n: number | null | undefined) => (n ? `${n}` : "");

/**
 * The set editor for a distance exercise: km, time and average heart rate. Speed and pace are
 * worked out as you type.
 */
export const RunEditor = ({
  title,
  initial,
  onSave,
  onClose,
  onTagOrNote,
  onDelete,
}: {
  title: string;
  /** The logged run being edited, or a ghost with the target km */
  initial: SetDraft | null;
  onSave: (draft: SetDraft) => void;
  onClose: () => void;
  /** A logged run only: saves what's here, then opens its tag and note sheet */
  onTagOrNote?: (draft: SetDraft) => void;
  /** A logged run only: deletes it */
  onDelete?: () => void;
}) => {
  const seg = initial?.segments[0];
  const [km, setKm] = useState(seg?.distanceM ? `${Math.round(seg.distanceM / 10) / 100}` : "");
  const [min, setMin] = useState(text(seg?.seconds ? Math.floor(seg.seconds / 60) : null));
  const [sec, setSec] = useState(text(seg?.seconds ? seg.seconds % 60 : null));
  const [hr, setHr] = useState(text(seg?.avgHr));

  const distanceM = toNumber(km) ? Math.round(toNumber(km)! * 1000) : null;
  const seconds = (toNumber(min) ?? 0) * 60 + (toNumber(sec) ?? 0) || null;
  const speed = speedKmh(distanceM, seconds);
  const pace = formatPace(distanceM, seconds);
  const draft = () => runDraft(distanceM, seconds, toNumber(hr) ? Math.round(toNumber(hr)!) : null);

  return (
    <Sheet visible onClose={onClose}>
      <P className="text-xl" fontFamily="Rubik-SemiBold" numberOfLines={1}>
        {title}
      </P>
      <Field label="Km" keyboardType="decimal-pad" value={km} onChangeText={setKm} autoFocus />
      <View className="gap-1.5">
        <P className="text-[13px] text-[#a1a1a6]">Time</P>
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Field label="Min" keyboardType="number-pad" value={min} onChangeText={setMin} />
          </View>
          <View className="flex-1">
            <Field
              label="Sec"
              keyboardType="number-pad"
              maxLength={2}
              placeholder="0–59"
              value={sec}
              onChangeText={setSec}
            />
          </View>
        </View>
      </View>
      <Field
        label="Average heart rate (bpm)"
        keyboardType="number-pad"
        placeholder="optional"
        value={hr}
        onChangeText={setHr}
      />
      <View className="flex-row items-center justify-between px-4 h-12 rounded-[14px] bg-[#2c2c2b]">
        <P className="text-[15px] text-[#a1a1a6]">Average speed</P>
        <P
          className="text-[15px] text-white"
          fontFamily="Rubik-SemiBold"
          style={{ fontVariant: ["tabular-nums"] }}
        >
          {speed != null ? `${speed} km/h · ${pace}` : "—"}
        </P>
      </View>
      {onTagOrNote && (
        <RealButton
          variant="neutral"
          icon="pricetag-outline"
          title="Tag or note"
          onPress={() => onTagOrNote(draft())}
        />
      )}
      <RealButton title="Save run" onPress={() => onSave(draft())} />
      {onDelete && (
        <RealButton variant="danger" icon="trash-outline" title="Delete run" onPress={onDelete} />
      )}
    </Sheet>
  );
};
