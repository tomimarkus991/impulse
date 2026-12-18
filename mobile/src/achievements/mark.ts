import { PATTERNS, type Pattern } from "../db/types";
import type { Glyph } from "./types";

/** An exercise's symbol; one with an unknown pattern gets the dumbbell. */
export const glyphOf = (pattern: string | null | undefined): Glyph =>
  (PATTERNS as readonly string[]).includes(pattern ?? "") ? (pattern as Pattern) : "arms";

/** The big number on a track's card. */
export const numberLine = (metric: "load" | "reps" | "hold", value: number) =>
  metric === "load" ? `+${value} kg` : metric === "hold" ? `${value} s` : `${value}`;
