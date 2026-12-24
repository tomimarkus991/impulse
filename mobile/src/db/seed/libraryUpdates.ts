/** A library exercise's columns that the phone database keeps a copy of. */
export type LibraryColumns = {
  id: string;
  name: string;
  kind: string;
  perSide: boolean;
  loadStyle: string;
  pattern: string;
  areas: string[];
};

/** The same columns as stored on the phone, with areas as JSON text. */
export type PhoneColumns = Omit<LibraryColumns, "areas"> & { areas: string };

/**
 * The phone rows to overwrite so they match the library again, for example after a rename.
 * Only exercises both the library and the phone have: personal exercises and library
 * exercises the user deleted are left alone.
 */
export const planLibraryUpdates = (
  library: LibraryColumns[],
  phone: PhoneColumns[]
): PhoneColumns[] => {
  const byId = new Map(library.map(e => [e.id, e]));
  return phone.flatMap(row => {
    const e = byId.get(row.id);
    if (!e) return [];
    const want: PhoneColumns = {
      id: e.id,
      name: e.name,
      kind: e.kind,
      perSide: e.perSide,
      loadStyle: e.loadStyle,
      pattern: e.pattern,
      areas: JSON.stringify(e.areas),
    };
    const same = (Object.keys(want) as (keyof PhoneColumns)[]).every(k => want[k] === row[k]);
    return same ? [] : [want];
  });
};
