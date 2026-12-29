import type { Badge, BadgeState } from "../achievements/types";

const unlocked = (badge: Badge): BadgeState => ({
  badge,
  unlockedAt: "2026-01-01T00:00:00.000Z",
  earnedBy: null,
  progress: 1,
  label: "",
  shinyAt: null,
  shinyBy: null,
});

/**
 * Welcome's three show cards, left to right: what the achievements look like before any are
 * earned. Shapes of real catalogue badges (a workout count, a skill, a track), never saved.
 */
export const WELCOME_CARDS: [BadgeState, BadgeState, BadgeState] = [
  unlocked({
    id: "welcome-workouts",
    kind: "consistency",
    name: "First workout",
    rule: "Finish your first workout",
    level: "beginner",
    mark: { glyph: "workouts", main: "1", sub: "workout" },
    source: { type: "workouts", value: 1 },
  }),
  unlocked({
    id: "welcome-skill",
    kind: "skill",
    name: "Handstand push-up",
    rule: "Do a working set of Handstand push-up",
    level: "elite",
    mark: { glyph: "vertical_push", main: "Handstand push-up", sub: "Skill" },
    source: { type: "skill", exerciseId: "welcome" },
  }),
  unlocked({
    id: "welcome-track",
    kind: "strength",
    name: "Pull-up +20 kg",
    rule: "A pull-up with +20 kg",
    level: "expert",
    mark: { glyph: "vertical_pull", main: "+20 kg", sub: "Pull-up" },
    source: {
      type: "track",
      trackId: "welcome",
      exerciseId: "welcome",
      metric: "load",
      value: 20,
    },
  }),
];
