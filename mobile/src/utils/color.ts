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

/** The colour turned `deg` round the colour wheel, its lightness and saturation kept */
export const shiftHue = (hex: string, deg: number) => {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  if (Number.isNaN(n)) return hex;
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(c => c / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const h0 =
    d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const h = (((h0 * 60 + deg) % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r1, g1, b1] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  const to = (v: number) => Math.round((v + m) * 255);
  return `#${((1 << 24) | (to(r1) << 16) | (to(g1) << 8) | to(b1)).toString(16).slice(1)}`;
};

/** "r,g,b" of a "#rrggbb" colour, or null when it isn't one */
export const rgbOf = (hex: string) => {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  if (!/^#?[0-9a-f]{6}/i.test(hex) || Number.isNaN(n)) return null;
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
};

/** A colour light enough that white on it barely shows (the white Resume and Finish pills) */
export const isLight = (hex: string) => {
  const rgb = rgbOf(hex);
  if (!rgb) return false;
  const [r, g, b] = rgb.split(",").map(Number);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.75;
};
