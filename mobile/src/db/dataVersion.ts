/**
 * A counter that goes up on every local data change (markDataChanged, a restore), so loaders can
 * reuse what they read until something changes.
 */
let version = 0;

export const bumpDataVersion = () => {
  version++;
};

/**
 * `load`, shared by every caller until the next data change: Progress's three hooks read the
 * history once per change instead of three times per visit. A failed load isn't kept.
 */
export const cachedUntilChange = <T>(load: () => Promise<T>) => {
  let loadedAt = -1;
  let pending: Promise<T> | null = null;
  return (): Promise<T> => {
    if (!pending || loadedAt !== version) {
      loadedAt = version;
      // Promise.resolve runs a drizzle query builder once: awaiting the builder itself queries again
      const p = Promise.resolve(load());
      pending = p;
      p.catch(() => {
        if (pending === p) pending = null;
      });
    }
    return pending;
  };
};
