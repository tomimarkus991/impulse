import type {
  Area,
  Digit,
  ExerciseKind,
  GlutePart,
  LoadStyle,
  Muscle,
  Pattern,
  Section,
} from "../db/types";

export const PATTERN_LABEL: Record<Pattern, string> = {
  vertical_pull: "Vertical pull",
  horizontal_pull: "Horizontal pull",
  vertical_push: "Vertical push",
  horizontal_push: "Horizontal push",
  straight_arm: "Straight arm",
  arms: "Arms",
  legs: "Legs",
  core: "Core",
  wrist_forearm: "Wrist & forearm",
  mobility: "Mobility",
  cardio: "Cardio",
};

export const AREA_LABEL: Record<Area, string> = {
  wrist: "Wrist",
  fingers: "Fingers",
  elbow: "Elbow",
  shoulder: "Shoulder",
  trapezius_neck: "Neck",
  lower_back: "Lower back",
  knee: "Knee",
  ankle: "Ankle",
  head: "Head",
};

export const DIGIT_LABEL: Record<Digit, string> = {
  thumb: "Thumb",
  index: "Index",
  middle: "Middle",
  ring: "Ring",
  little: "Little",
};

export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: "Chest",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  forearms: "Forearms",
  lats: "Lats",
  upper_back: "Upper back",
  traps: "Traps",
  abs: "Abs",
  obliques: "Obliques",
  // "Lower back" is the joint (AREA_LABEL): Body lists both, so the muscle says so
  lower_back: "Lower back muscles",
  glutes: "Glutes",
  hip_flexors: "Hip flexors",
  quads: "Quads",
  hamstrings: "Hamstrings",
  adductors: "Adductors",
  calves: "Calves",
  shins: "Shins",
};

export const GLUTE_PART_LABEL: Record<GlutePart, string> = {
  max: "Glute max",
  side: "Glute med & min",
};

export const KIND_LABEL: Record<ExerciseKind, string> = {
  reps: "Reps",
  time: "Hold (seconds)",
  duration: "Duration (minutes)",
  distance: "Distance (km, time, heart rate)",
};

export const LOAD_STYLE_LABEL: Record<LoadStyle, string> = {
  bodyweight: "Bodyweight (+ added kg, bands)",
  external: "Weight held (kg)",
};

export const SECTIONS: Section[] = ["warmup", "main", "accessory"];
export const SECTION_LABEL: Record<Section, string> = {
  warmup: "Warm-up",
  main: "Main",
  accessory: "Accessory",
};

/**
 * What a section changes, under the item editor's section tabs. Each line follows the code:
 * Warm-ups drop their rest and stay out of volume and the effort guess (still in sets and time);
 * record cards are Main only; the ready warm-up weighs Main double.
 */
export const SECTION_HELP: Record<Section, string> = {
  warmup: "Easy sets to get warm, no rest between them. They stay out of your volume and effort.",
  main: "A move you're building. Its records show on Progress, and the ready warm-up is picked mostly for these.",
  accessory: "Extra work after Main, like core, grip or arms. No record cards on Progress.",
};

export const STRENGTHS = ["light", "medium", "heavy", "extra_heavy"] as const;
export const STRENGTH_LABEL: Record<(typeof STRENGTHS)[number], string> = {
  light: "Light",
  medium: "Medium",
  heavy: "Heavy",
  extra_heavy: "Extra heavy",
};

export const BAND_IMAGES = ["band-thin", "band-medium", "band-thick", "band-extra-thick"] as const;
export type BandImage = (typeof BAND_IMAGES)[number];

/** Short kind names for tabs and badges, where KIND_LABEL is too long. */
export const KIND_SHORT: Record<ExerciseKind, string> = {
  reps: "Reps",
  time: "Hold",
  duration: "Duration",
  distance: "Distance",
};

/** Categorical colour per movement pattern, so the exercise library reads as a rainbow. */
export const PATTERN_COLOR: Record<Pattern, string> = {
  vertical_pull: "#5E5CE6",
  horizontal_pull: "#40C8E0",
  vertical_push: "#FF9F0A",
  horizontal_push: "#FFD60A",
  straight_arm: "#BF5AF2",
  arms: "#FF375F",
  legs: "#30D158",
  core: "#66D4CF",
  wrist_forearm: "#AC8E68",
  mobility: "#C6E264",
  cardio: "#FF453A",
};
