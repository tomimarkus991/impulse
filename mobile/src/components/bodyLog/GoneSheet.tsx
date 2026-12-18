import React, { useEffect, useState } from "react";
import { markGone, markGoneByDate } from "../../db/bodyLog";
import { LASTED, LASTED_LABEL, type Lasted } from "../../workout/bodyLog";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { Chips } from "./Chips";

/**
 * "It's gone": closes an ongoing log. One from before today saves at once, how long it lasted
 * counted from its start; on the day it started this asks, and the answer may stay unpicked.
 */
export const GoneSheet = ({ logId, onClose }: { logId: string; onClose: () => void }) => {
  const [lasted, setLasted] = useState<Lasted | null>(null);
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    if (markGoneByDate(logId)) onClose();
    else setAsk(true);
    // Once per log: onClose changes with every render of the parent
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logId]);
  if (!ask) return null;
  return (
    <Sheet visible onClose={onClose}>
      <P className="text-xl" fontFamily="Rubik-SemiBold">
        How long did it last?
      </P>
      <Chips
        options={LASTED.filter(l => l === "minutes" || l === "hours")}
        labels={LASTED_LABEL}
        value={lasted}
        onChange={setLasted}
      />
      <RealButton
        variant="success"
        title="Save"
        onPress={() => {
          markGone(logId, lasted);
          onClose();
        }}
      />
    </Sheet>
  );
};
