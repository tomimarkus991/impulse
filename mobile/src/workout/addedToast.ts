/**
 * The one toast after the add picker closes, for everything added while it was open: one or two
 * names ("Face pull and Hammer curl added", under a cheer), or a count with the sets each got.
 * Null when nothing was added.
 */
export const addedToast = (
  names: string[],
  setsEach: number
):
  | { names: string; count: null }
  | { names: null; count: { title: string; detail: string } }
  | null => {
  if (!names.length) return null;
  if (names.length <= 2) return { names: `${names.join(" and ")} added`, count: null };
  return {
    names: null,
    count: {
      title: `${names.length} exercises added`,
      detail: `${setsEach} ${setsEach === 1 ? "set" : "sets"} each`,
    },
  };
};
