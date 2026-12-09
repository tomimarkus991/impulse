import React, { useState } from "react";
import { markGone } from "../../db/bodyLog";
import { LASTED, LASTED_LABEL, type Lasted } from "../../workout/bodyLog";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { Chips } from "./Chips";

/** "It's gone": closes an ongoing log; how long it lasted may stay unpicked */
export const GoneSheet = ({ logId, onClose }: { logId: string; onClose: () => void }) => {
  const [lasted, setLasted] = useState<Lasted | null>(null);
  return (
    <Sheet visible onClose={onClose}>
      <P className="text-xl" fontFamily="Rubik-SemiBold">
        How long did it last?
      </P>
      <Chips options={LASTED} labels={LASTED_LABEL} value={lasted} onChange={setLasted} />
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
