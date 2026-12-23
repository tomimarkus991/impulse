import React, { useState } from "react";
import { Pressable } from "react-native";
import { STOP_SHORT, STOP_SHORT_WHY } from "../../workout/loadPlan";
import { P } from "../P";
import { AskSheet } from "../ui/AskSheet";
import { RealButton } from "../ui/RealButton";

/** The tendon plan card's "Stop 2–3 reps short": underlined, a tap says why */
export const StopShortHint = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${STOP_SHORT}, why`}
        onPress={() => setOpen(true)}
        hitSlop={6}
        className="self-start"
      >
        <P
          className="text-[13px]"
          style={{
            color: "#64d2ff",
            textDecorationLine: "underline",
            textDecorationStyle: "dashed",
          }}
        >
          {STOP_SHORT}
        </P>
      </Pressable>
      {open && (
        <AskSheet title={STOP_SHORT} body={STOP_SHORT_WHY} onCancel={() => setOpen(false)}>
          <RealButton variant="neutral" title="Got it" onPress={() => setOpen(false)} />
        </AskSheet>
      )}
    </>
  );
};
