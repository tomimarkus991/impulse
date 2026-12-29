/** The glyphs a decrypting headline cycles through before each letter lands. */
export const GLYPHS = "力動走跳強体心技筋鍛練勝道気光";

/** One letter of a decrypt frame: its glyph while it hasn't landed, null once it has. */
export type Slot = { char: string; glyph: string | null };

/**
 * One frame of the decrypt (design-library signature 2): letters land left to right as
 * `progress` goes 0 → 1, the rest show a random glyph. Spaces never scramble.
 */
export const decryptFrame = (
  text: string,
  progress: number,
  pick: () => number = Math.random
): Slot[] => {
  const chars = [...text];
  const landed = Math.floor(Math.min(1, Math.max(0, progress)) * chars.length);
  return chars.map((char, i) => ({
    char,
    glyph:
      i < landed || char.trim() === ""
        ? null
        : GLYPHS[Math.floor(pick() * GLYPHS.length) % GLYPHS.length],
  }));
};
