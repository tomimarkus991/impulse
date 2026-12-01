import { PATTERNS, type Pattern, type SelectExercise } from "../db/types";

const byName = (a: SelectExercise, b: SelectExercise) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

export const searchExercises = (
  exercises: SelectExercise[],
  query: string,
  pattern: Pattern | null,
  { includeArchived = false } = {}
) => {
  const needle = query.trim().toLowerCase();
  return exercises
    .filter(e => includeArchived || !e.archived)
    .filter(e => !pattern || e.pattern === pattern)
    .filter(e => !needle || e.name.toLowerCase().includes(needle))
    .sort(byName);
};

export const groupByPattern = (exercises: SelectExercise[]) =>
  PATTERNS.map(pattern => ({
    pattern,
    items: exercises.filter(e => e.pattern === pattern).sort(byName),
  })).filter(g => g.items.length > 0);
