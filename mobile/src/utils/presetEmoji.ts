/**
 * A preset's emoji (roadmap 40): one emoji kept beside the title, never in it. The box on the
 * name form is a plain TextInput, so whatever the keyboard types goes through lastEmoji.
 */

// One emoji as the keyboard types it: a flag (two regional letters), a keycap, a black flag with
// tag letters (England), or a pictograph with its skin tone or variation selector, joined to more
// with zero-width joiners (a family)
const PART = "\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier})?";
const EMOJI = new RegExp(
  [
    "\\p{Regional_Indicator}{2}",
    "[0-9#*]\\uFE0F?\\u20E3",
    "\\u{1F3F4}[\\u{E0020}-\\u{E007E}]+\\u{E007F}",
    `${PART}(?:\\u200D${PART})*`,
  ].join("|"),
  "gu"
);
const ANY_EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u;

type Segmenter = { segment: (text: string) => Iterable<{ segment: string }> };
type SegmenterClass = new (locale?: string, options?: { granularity: "grapheme" }) => Segmenter;

// Hermes may not have Intl.Segmenter; the regex covers what keyboards type
const segmenterClass = (Intl as unknown as { Segmenter?: SegmenterClass }).Segmenter;

/**
 * The last emoji in what was typed, whole, or null when there is none. Letters and other text
 * are dropped, and typing a second emoji after the first replaces it.
 */
export const lastEmoji = (
  text: string,
  Segmenter: SegmenterClass | null = segmenterClass ?? null
): string | null => {
  if (Segmenter) {
    const graphemes = [...new Segmenter(undefined, { granularity: "grapheme" }).segment(text)];
    const emoji = graphemes.map(g => g.segment).filter(g => ANY_EMOJI.test(g));
    return emoji.at(-1) ?? null;
  }
  return text.match(EMOJI)?.at(-1) ?? null;
};

// Past this many characters a name gets the emoji on its own line above it, where there is room
const LONG_TITLE = 14;

/** True when the name is long enough that the emoji goes on its own line instead of inline. */
export const emojiOnOwnLine = (title: string) => [...title].length > LONG_TITLE;

/** The name with its emoji in front, for one-line places: "🦵 Legs". */
export const withEmoji = (title: string, emoji: string | null | undefined) =>
  emoji ? `${emoji} ${title}` : title;
