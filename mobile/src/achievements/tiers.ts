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
