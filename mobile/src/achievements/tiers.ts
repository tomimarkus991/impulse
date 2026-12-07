/** The 10 rarity tiers, lowest first (spec 1). Shiny is a variant, not a tier. */
export const TIERS = [
  "chalk",
  "grip",
  "iron",
  "holo",
  "steel",
  "foil",
  "mural",
  "living_mural",
  "gold",
  "prism",
] as const;
export type Tier = (typeof TIERS)[number];

export const TIER_NAME: Record<Tier, string> = {
  chalk: "Chalk",
  grip: "Grip",
  iron: "Iron",
  holo: "Holo",
  steel: "Steel",
  foil: "Foil",
  mural: "Mural",
  living_mural: "Living Mural",
  gold: "Gold",
  prism: "Prism",
};

/** The frame colour of each tier's plain card (v1, before the Skia effects). */
export const TIER_COLOR: Record<Tier, string> = {
  chalk: "#8E8E93",
  grip: "#30D158",
  iron: "#0A84FF",
  holo: "#BF5AF2",
  steel: "#C7CCD6",
  foil: "#64D2FF",
  mural: "#FF9F0A",
  living_mural: "#FF6B35",
  gold: "#FFD60A",
  prism: "#FF375F",
};

export const tierRank = (tier: Tier) => TIERS.indexOf(tier);

const LEVEL_TIER: Record<string, Tier> = {
  beginner: "grip",
  intermediate: "iron",
  advanced: "steel",
  expert: "mural",
  elite: "gold",
};

/** A skill's tier from its exercise level (spec 3.1); no level is Grip. */
export const tierOfLevel = (level: string | null | undefined): Tier =>
  (level && LEVEL_TIER[level]) || "grip";

/** Which effect layers a tier draws (spec 1); each tier keeps the ones below it. */
export type Layers = {
  /** A soft light sweep when the card opens (Grip+) */
  sweep: boolean;
  /** A glowing edge and a slow pulsing backlight (Iron+) */
  glow: boolean;
  /** A rainbow band over the art window that follows the tilt (Holo+) */
  holo: boolean;
  /** A brushed metallic frame (Steel+) */
  brushed: boolean;
  /** An etched foil pattern over the whole card (Foil+) */
  foil: boolean;
  /** Full art: the scene fills the card (Mural, Living Mural) */
  mural: boolean;
  /** No frame; the name sits on a strip (Mural, Living Mural) */
  frameless: boolean;
  /** The scene drifts slowly behind the character (Living Mural) */
  drift: boolean;
  /** Rising sparks and a tilt shine (Gold+) */
  sparks: boolean;
  /** Rainbow border, aura, star field, the character moving on its own (Prism) */
  prism: boolean;
  /** The colours of the foil and the frame */
  palette: "rainbow" | "gold" | "prism";
};

export const tierLayers = (tier: Tier): Layers => {
  const r = tierRank(tier);
  const muralTier = tier === "mural" || tier === "living_mural";
  return {
    sweep: r >= tierRank("grip"),
    glow: r >= tierRank("iron"),
    holo: r >= tierRank("holo"),
    brushed: r >= tierRank("steel"),
    // Mural is full art on its own; Living Mural adds the Foil back (spec 1)
    foil: r >= tierRank("foil") && tier !== "mural",
    mural: muralTier,
    frameless: muralTier,
    drift: tier === "living_mural",
    sparks: r >= tierRank("gold"),
    prism: tier === "prism",
    palette: tier === "gold" ? "gold" : tier === "prism" ? "prism" : "rainbow",
  };
};

/** The tier a card is drawn as: a Mural with no scene image looks like Foil (spec 3.1). */
export const visualTier = (tier: Tier, hasScene: boolean): Tier =>
  (tier === "mural" || tier === "living_mural") && !hasScene ? "foil" : tier;

export type Place = "thumb" | "grid" | "large";

/** Spec 1 "Where it animates": large cards always, the grid only Gold and Prism, thumbs never. */
export const animates = (tier: Tier, place: Place) =>
  place === "large" || (place === "grid" && tierRank(tier) >= tierRank("gold"));

/** Only large cards (the detail and the finish card) read the phone's tilt. */
export const tilts = (place: Place) => place === "large";

/** How far a Shiny's art and frame are turned around the colour wheel (spec 3.6). */
export const SHINY_HUE = 150;

const hex2 = (n: number) =>
  Math.round(Math.max(0, Math.min(255, n)))
    .toString(16)
    .padStart(2, "0")
    .toUpperCase();

/** "#FF0000" turned 120° → "#00FF00"; greys stay grey. */
export const hueShift = (hex: string, deg: number) => {
  const n = parseInt(hex.slice(1, 7), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return `#${hex2(r * 255)}${hex2(g * 255)}${hex2(b * 255)}`;
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (((h * 60 + deg) % 360) + 360) % 360;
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
  return `#${hex2((r1 + m) * 255)}${hex2((g1 + m) * 255)}${hex2((b1 + m) * 255)}`;
};

/** A 4×5 colour matrix (Skia `ColorMatrix`) turning hue by `deg`, keeping luminance. */
export const hueMatrix = (deg: number): number[] => {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const [lr, lg, lb] = [0.213, 0.715, 0.072];
  return [
    lr + c * (1 - lr) - s * lr,
    lg - c * lg - s * lg,
    lb - c * lb + s * (1 - lb),
    0,
    0,
    lr - c * lr + s * 0.143,
    lg + c * (1 - lg) + s * 0.14,
    lb - c * lb - s * 0.283,
    0,
    0,
    lr - c * lr - s * (1 - lr),
    lg - c * lg + s * lg,
    lb + c * (1 - lb) + s * lb,
    0,
    0,
    0,
    0,
    0,
    1,
    0,
  ];
};
