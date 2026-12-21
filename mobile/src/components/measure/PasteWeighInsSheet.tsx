import { format } from "date-fns";
import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { loadWeighIns, saveWeighIns } from "../../db/measurements";
import { entryAt } from "../../measure/backdate";
import { parseWeighInPaste, type PasteLine } from "../../measure/paste";
import { Field } from "../ui/Field";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";

const GREY = "#8e8e93";
const RED = "#ff6961";

const Tag = ({ label }: { label: string }) => (
  <View className="rounded-full bg-[#3a3a39] px-2 py-px">
    <P className="text-[11px] text-[#a1a1a6]">{label}</P>
  </View>
);

/** One preview row: what a pasted line was read as, or why it's skipped */
const Row = ({ line, first }: { line: PasteLine; first: boolean }) => {
  const color = line.kind === "ok" ? undefined : line.kind === "dup" ? GREY : RED;
  return (
    <View
      className={`flex-row items-center gap-2 py-2 ${first ? "" : "border-t border-[#222221]"}`}
    >
      <View className="flex-1 flex-row flex-wrap items-center gap-1.5">
        <P className="text-[14px]" style={color ? { color } : undefined} numberOfLines={1}>
          {line.kind === "bad" ? `"${line.line}"` : format(line.day, "EEE d MMM yyyy")}
        </P>
        {line.kind !== "ok" && <Tag label={line.reason} />}
      </View>
      <P
        className="text-[14px]"
        fontFamily="Rubik-SemiBold"
        style={[{ fontVariant: ["tabular-nums"] }, color ? { color } : undefined]}
      >
        {line.kind === "bad" ? "—" : `${line.kg.toFixed(1)} kg`}
      </P>
    </View>
  );
};

/**
 * Paste a list of past weigh-ins, one per line, date then kg. A preview shows what each line was
 * read as; days already logged and lines it can't read are skipped. Each is saved for that
 * day's morning, like a single past weigh-in.
 */
export const PasteWeighInsSheet = ({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  /** After saving, with how many were saved */
  onSaved?: (count: number) => void;
}) => {
  const now = useMemo(() => new Date(), []);
  const existing = useMemo(() => loadWeighIns(), []);
  const [text, setText] = useState("");
  const lines = useMemo(() => parseWeighInPaste(text, existing, now), [text, existing, now]);
  const ok = lines.filter(l => l.kind === "ok");

  const save = () => {
    saveWeighIns(ok.map(l => ({ kg: l.kg, at: entryAt(l.day, now) })));
    onSaved?.(ok.length);
    onClose();
  };

  return (
    <Sheet visible onClose={onClose}>
      <View className="gap-1">
        <P className="text-xl" fontFamily="Rubik-SemiBold" accessibilityRole="header">
          Paste weigh-ins
        </P>
        <P className="text-[15px] text-[#a1a1a6]">
          One per line, the date then kg, like 2022-01-14 78.4 or 14.01.2022 78,4.
        </P>
      </View>
      <Field
        multiline
        value={text}
        onChangeText={setText}
        placeholder={"2022-01-14 78.4\n15.01.2022 78,1"}
        autoCorrect={false}
        autoCapitalize="none"
        accessibilityLabel="Weigh-ins to paste"
        style={{ fontVariant: ["tabular-nums"] }}
      />
      {lines.length > 0 && (
        <View className="rounded-[12px] bg-[#2c2c2b] px-3 py-1">
          {lines.map((l, i) => (
            <Row key={i} line={l} first={i === 0} />
          ))}
        </View>
      )}
      <RealButton
        title={
          ok.length === 0
            ? "Save weigh-ins"
            : `Save ${ok.length} weigh-in${ok.length === 1 ? "" : "s"}`
        }
        disabled={ok.length === 0}
        onPress={save}
      />
    </Sheet>
  );
};
