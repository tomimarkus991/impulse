/** A quick word of encouragement for the workout toast: an emoji and a short line. */
export type Cheer = { icon: string; title: string };

export const CHEERS: Cheer[] = [
  { icon: "💪", title: "Looking strong" },
  { icon: "🔥", title: "Keep going" },
  { icon: "⚡", title: "One more!" },
  { icon: "🙌", title: "Nice, extra work" },
  { icon: "🚀", title: "You're on a roll" },
  { icon: "🏆", title: "That's the spirit" },
];

/** The cheer for the n-th toast of a visit: they take turns, so two in a row never match. */
export const cheerAt = (n: number): Cheer =>
  CHEERS[((n % CHEERS.length) + CHEERS.length) % CHEERS.length];
