import type { ImageSourcePropType } from "react-native";
import type { IconName } from "../components/ui/Icon";
import type { BadgeKind } from "./types";

/** Cut-outs in mobile/assets/badges; add a line when a new image lands (docs/badge-art-prompts.md). */
const ART: Record<string, ImageSourcePropType> = {
  "pull-up": require("../../assets/badges/pull-up.png"),
  "push-up": require("../../assets/badges/push-up.png"),
  dip: require("../../assets/badges/dip.png"),
  "l-sit": require("../../assets/badges/l-sit.png"),
  // Stand-in until a front lever cut-out exists
  "front-lever": require("../../assets/badges/pull-up.png"),
};

/**
 * Scenes for Mural and Living Mural cards in mobile/assets/badges/scenes (spec 6): background only,
 * drawn with `cover` behind the cut-out. A Mural with no scene is drawn as Foil (`visualTier`).
 */
const SCENES: Record<string, ImageSourcePropType> = {
  "front-lever": require("../../assets/badges/scenes/front-lever.jpg"),
};

/** The first art id that has a scene, or null. */
export const sceneFor = (ids: string[]): ImageSourcePropType | null => {
  for (const id of ids) if (SCENES[id]) return SCENES[id];
  return null;
};

/** "Freestanding HSPU" → "freestanding-hspu": the art id of an exercise name. */
export const artIdOf = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** The first art id that has an image, or null (the card shows the kind's icon). */
export const artFor = (ids: string[]): ImageSourcePropType | null => {
  for (const id of ids) if (ART[id]) return ART[id];
  return null;
};

/** Spec 6's fallback, from the app's own icon set. */
export const FALLBACK_ICON: Record<BadgeKind, IconName> = {
  skill: "step",
  strength: "barbell",
  consistency: "flame",
  smart: "scale",
};
