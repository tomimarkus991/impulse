/** A quick word of encouragement for the workout toast: an emoji and a short line. */
export type Cheer = { icon: string; title: string };

/** After + Set */
export const CHEERS: Cheer[] = [
  { icon: "💪", title: "Looking strong" },
  { icon: "🔥", title: "Keep going" },
  { icon: "⚡", title: "One more!" },
  { icon: "🙌", title: "Nice, extra work" },
  { icon: "🚀", title: "You're on a roll" },
  { icon: "🏆", title: "That's the spirit" },
  { icon: "🦍", title: "Beast mode" },
  { icon: "🧱", title: "Brick by brick" },
  { icon: "🎯", title: "Locked in" },
  { icon: "🌋", title: "Bringing the heat" },
  { icon: "🐂", title: "Strong as an ox" },
  { icon: "💎", title: "Pure quality" },
  { icon: "🥇", title: "Gold-medal effort" },
  { icon: "🛠️", title: "Building it up" },
  { icon: "😤", title: "No stopping you" },
  { icon: "🌱", title: "Growing stronger" },
  { icon: "⏫", title: "Level up" },
  { icon: "🫡", title: "Respect" },
];

/** After adding an exercise to the workout */
export const NEW_EXERCISE_CHEERS: Cheer[] = [
  { icon: "🧩", title: "New piece in" },
  { icon: "🎲", title: "Mixing it up" },
  { icon: "➕", title: "Adding to the menu" },
  { icon: "🧪", title: "Trying something new" },
];

/** The n-th cheer of a visit: they take turns, so two in a row never match. */
export const cheerAt = (n: number, list: Cheer[] = CHEERS): Cheer =>
  list[((n % list.length) + list.length) % list.length];
