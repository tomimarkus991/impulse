/** The first number in a label (`"+14 kg"` → 14), to tell up from down. */
export const numberIn = (text: string) => {
  const m = text.match(/-?\d+(?:[.,]\d+)?/);
  return m ? Number(m[0].replace(",", ".")) : NaN;
};

/** 1 when the number went up, -1 when it went down; no number (`"—"`) counts as 0. */
export const rollDirection = (from: string, to: string): 1 | -1 =>
  (numberIn(to) || 0) < (numberIn(from) || 0) ? -1 : 1;
