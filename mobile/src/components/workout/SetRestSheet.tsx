import React, { useState } from "react";
import { formatSeconds } from "../../workout/formatTarget";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { RestPicker } from "../ui/RestPicker";
import { Sheet } from "../ui/Sheet";

/**
 * A logged set's rest before it, changed by hand: the timer only knows what it ran, and some rests
 * run longer. The same wheels as an exercise's rest; Remove rest when it has one.
 */
export const SetRestSheet = ({
  number,
  restSec,
  onSave,
  onClose,
}: {
  /** The work set's number, 1 first */
  number: number;
  restSec: number | null;
  onSave: (restSec: number | null) => void;
  onClose: () => void;
}) => {
  const [value, setValue] = useState(restSec);
  return (
    <Sheet visible onClose={onClose}>
      <P className="text-xl" fontFamily="Rubik-SemiBold">
        Rest before set {number}
      </P>
      <P className="text-[15px] text-[#a1a1a6]">
        {restSec != null
          ? `The timer saved ${formatSeconds(restSec)}. Change it if you rested longer.`
          : "No timer ran before this set. Pick how long you rested."}
      </P>
      <RestPicker value={restSec} onChange={setValue} size={40} />
      <RealButton title="Save" onPress={() => onSave(value)} />
      {restSec != null && (
        <RealButton variant="outline" title="Remove rest" onPress={() => onSave(null)} />
      )}
    </Sheet>
  );
};
