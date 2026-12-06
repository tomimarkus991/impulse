/**
 * A band's stored name is the typed name plus a separate ending field, prefilled with "band":
 * "Medium" + "band" is saved as "Medium band". The ending is skipped when the name already ends with it.
 */
export const joinBandName = (name: string, suffix: string) => {
  const n = name.trim();
  const s = suffix.trim();
  if (!n) return "";
  if (!s || n.toLowerCase().endsWith(` ${s.toLowerCase()}`)) return n;
  return `${n} ${s}`;
};

/** Splits a saved name back into the two fields: a trailing " band" goes to the ending field. */
export const splitBandName = (full: string) => {
  const m = full.trim().match(/^(.+)\s+(bands?)$/i);
  return m ? { name: m[1], suffix: m[2] } : { name: full.trim(), suffix: "" };
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const dropWord = (text: string, word: string) =>
  text
    .replace(new RegExp(`(^|\\s)${escape(word)}(?=\\s|$)`, "gi"), " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * A band's name for a small chip: the word "band" goes ("Red band 2" → "Red 2"), and so does the
 * brand when its logo stands in front ("Gornation band 2" → "2"). A name that would end up empty
 * keeps what it had before that step.
 */
export const shortBandName = (name: string, logoBrand?: string | null) => {
  const full = name.trim();
  const noBand = dropWord(full, "band") || full;
  const brand = logoBrand?.trim();
  return (brand && dropWord(noBand, brand)) || noBand;
};
