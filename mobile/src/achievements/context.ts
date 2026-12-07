import { formatDistanceStrict } from "date-fns";
import type { BadgeSource, BadgeState } from "./types";

const stepLabel = (src: BadgeSource) => {
  if (src.type !== "track") return null;
  if (src.metric === "load") return `+${src.value} kg`;
  return src.metric === "hold" ? `${src.value} s` : `${src.value} reps`;
};

/**
 * Spec 2.5: the finish card's line, "3 reps · after 8 months at +20 kg". `setText` is the
 * earning set, formatted; a track step adds how long the user sat at the step before. A Shiny
 * shows the set alone. Null when nothing is known (a badge earned by a whole workout).
 */
export const contextLine = (
  state: BadgeState,
  all: BadgeState[],
  setText: string | null,
  shiny = false
): string | null => {
  const at = state.unlockedAt;
  if (!at || !setText) return null;
  const group = state.badge.group;
  const i = all.findIndex(s => s.badge.id === state.badge.id);
  const prev =
    !shiny && group && i > 0
      ? all
          .slice(0, i)
          .filter(s => s.badge.group === group && s.unlockedAt && s.unlockedAt < at)
          .at(-1)
      : undefined;
  const label = prev && stepLabel(prev.badge.source);
  return prev?.unlockedAt && label
    ? `${setText} · after ${formatDistanceStrict(new Date(prev.unlockedAt), new Date(at))} at ${label}`
    : setText;
};
