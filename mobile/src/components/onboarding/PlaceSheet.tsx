import React, { useState } from "react";
import { setPlace, type Gear, type Place, type PlaceKind } from "../../settings/profile";
import { P } from "../P";
import { RealButton } from "../ui/RealButton";
import { Sheet } from "../ui/Sheet";
import { PlaceFields } from "./PlaceFields";

/** Settings' "Where you train": the first-launch choice again, saved with Save. */
export const PlaceSheet = ({ place, onClose }: { place: Place | null; onClose: () => void }) => {
  const [kind, setKind] = useState<PlaceKind | null>(place?.place ?? null);
  const [gear, setGear] = useState<Gear[]>(place?.gear ?? []);
  return (
    <Sheet visible onClose={onClose}>
      <P className="text-xl" fontFamily="Rubik-SemiBold">
        Where do you train?
      </P>
      <PlaceFields place={kind} gear={gear} onPlace={setKind} onGear={setGear} />
      <RealButton
        title="Save"
        disabled={!kind}
        onPress={() => {
          if (kind) setPlace({ place: kind, gear });
          onClose();
        }}
      />
    </Sheet>
  );
};
