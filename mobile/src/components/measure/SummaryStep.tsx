import { format } from "date-fns";
import React from "react";
import { View } from "react-native";
import { changeColor, signed } from "../../measure/display";
import type { SummaryRow } from "../../measure/flow";
import type { SiteKey } from "../../measure/sites";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { RealChip } from "../ui/RealChip";
import { StepBody } from "./StepBody";

const AMBER = "#F5C542";

const Row = ({
  row,
  first,
  onRedo,
}: {
  row: SummaryRow;
  first: boolean;
  onRedo: (k: SiteKey) => void;
}) => (
  <View className={`py-3 gap-2 ${first ? "" : "border-t border-[#2c2c2b]"}`}>
    <View className="flex-row items-baseline gap-2.5">
      <P className="flex-1 text-[15px]" numberOfLines={1}>
        {row.label}
      </P>
      <P
        className="text-[15px]"
        fontFamily="Rubik-SemiBold"
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {`${row.cm.toFixed(1)} cm`}
      </P>
      {row.change == null ? (
        <P className="min-w-[40px] text-right text-[13px] text-[#8e8e93]">first</P>
      ) : (
        <P
          className="min-w-[40px] text-right text-[13px]"
          fontFamily="Rubik-Medium"
          style={{ color: changeColor(row.change) }}
        >
          {signed(row.change)}
        </P>
      )}
    </View>
    {row.apart != null && (
      <View className="flex-row items-center gap-3">
        <P className="flex-1 text-[13px]" style={{ color: AMBER }}>
          {`${row.apart.toFixed(1)} cm apart, check the tape spot`}
        </P>
        <RealChip label="Redo" onPress={() => onRedo(row.site)} />
      </View>
    )}
    {row.jumpSince != null && row.change != null && (
      <View className="flex-row items-center gap-3">
        <P className="flex-1 text-[13px]" style={{ color: AMBER }}>
          {`${signed(row.change)} cm since ${format(new Date(row.jumpSince), "d MMM")}, measure again to be sure`}
        </P>
        {row.apart == null && <RealChip label="Redo" onPress={() => onRedo(row.site)} />}
      </View>
    )}
  </View>
);

/** Step 5: every value with its change since the last non-pumped session, then Save */
export const SummaryStep = ({
  now,
  rows,
  sinceAt,
  pumped,
  weightWaist,
  canSave,
  canMeasureAgain,
  onRedo,
  onSave,
  onMeasureAgain,
}: {
  now: Date;
  rows: SummaryRow[];
  /** The last non-pumped session the changes are against */
  sinceAt: string | null;
  pumped: boolean;
  weightWaist: string | null;
  canSave: boolean;
  canMeasureAgain: boolean;
  onRedo: (k: SiteKey) => void;
  onSave: () => void;
  onMeasureAgain: () => void;
}) => (
  <StepBody
    buttons={
      <>
        <RealButton title="Save" disabled={!canSave} onPress={onSave} />
        {canMeasureAgain && (
          <RealButton title="Measure once more" variant="neutral" onPress={onMeasureAgain} />
        )}
      </>
    }
  >
    <View className="gap-1 pt-4">
      <P className="text-[28px]" fontFamily="Rubik-SemiBold" accessibilityRole="header">
        {format(now, "EEE d MMM")}
      </P>
      {sinceAt && (
        <P className="text-[15px] text-[#a1a1a6]">
          {`Change since ${format(new Date(sinceAt), "d MMM")}`}
        </P>
      )}
    </View>
    {pumped && (
      <View className="rounded-2xl p-3 bg-[#3a2a0f] border border-[#6b4d14]">
        <P className="text-[14px]" style={{ color: AMBER }}>
          Measured within a day of training, so it&apos;s left out of change since last.
        </P>
      </View>
    )}
    {weightWaist && (
      <P className="text-[15px]" fontFamily="Rubik-Medium">
        {weightWaist}
      </P>
    )}
    <View className="rounded-[18px] bg-[#222221] px-4 py-1">
      {rows.length === 0 ? (
        <P className="py-3 text-[15px] text-[#8e8e93]">No spots measured</P>
      ) : (
        rows.map((r, i) => (
          <Row key={`${r.site}.${r.side}`} row={r} first={i === 0} onRedo={onRedo} />
        ))
      )}
    </View>
  </StepBody>
);
