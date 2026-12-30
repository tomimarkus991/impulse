import type { Section } from "../db/types";
import type { PlaceKind } from "../settings/profile";

/** A library exercise, by its exact name, for the starter Legs workout. */
export type StarterItem = { name: string; section: Section; sets: number };

const main = (name: string): StarterItem => ({ name, section: "main", sets: 3 });
const accessory = (name: string): StarterItem => ({ name, section: "accessory", sets: 2 });

/**
 * Beginner glute moves for an empty Legs workout, when the first-launch goal picks include Glutes.
 * The gym gets the barbell and machines; anywhere else (home, both, or a skipped question) gets
 * moves that need nothing more than a step.
 */
export const glutesStarter = (place: PlaceKind | null): StarterItem[] =>
  place === "gym"
    ? [
        main("Hip thrust"),
        main("Leg Press"),
        main("Step-up"),
        accessory("One-Legged Cable Kickback"),
      ]
    : [
        main("Glute bridge"),
        main("Single leg hip thrust"),
        main("Step-up"),
        accessory("Glute Kickback"),
      ];
