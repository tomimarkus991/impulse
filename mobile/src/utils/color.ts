/**
 * The colour mixed toward white, so a dark routine colour (a deep blue Push) stays readable as
 * text on the bubble's dark centre.
 */
export const lighten = (hex: string, amount = 0.45) => {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  if (Number.isNaN(n)) return hex;
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
};
