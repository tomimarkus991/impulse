import type { Pattern } from "../db/types";

/** The create form's three pages, which are the edit form's three tabs */
export type FormPage = "name" | "logging" | "muscles";

export const PAGES: FormPage[] = ["name", "logging", "muscles"];

/** The heading while creating; page 1 shows "New exercise" instead */
export const PAGE_TITLE: Record<FormPage, string> = {
  name: "Name it",
  logging: "How you log it",
  muscles: "Muscles & more",
};

/** The edit form's tab labels */
export const TAB_LABEL: Record<FormPage, string> = {
  name: "Name",
  logging: "Logging",
  muscles: "Muscles",
};

export const pageBefore = (page: FormPage): FormPage | null =>
  PAGES[PAGES.indexOf(page) - 1] ?? null;

export const pageAfter = (page: FormPage): FormPage | null =>
  PAGES[PAGES.indexOf(page) + 1] ?? null;

/** Page 1 holds the two things an exercise can't be saved without: a name and a pattern */
export const canGoOn = (
  page: FormPage,
  { name, pattern }: { name: string; pattern: Pattern | null }
) => page !== "name" || (!!name.trim() && !!pattern);

export type ChangedFields = {
  name: boolean;
  kind: boolean;
  perSide: boolean;
  loadStyle: boolean;
  pattern: boolean;
  areas: boolean;
  muscles: boolean;
  equipment: boolean;
  level: boolean;
  settings: boolean;
};

/** Which edit tabs get the changed dot */
export const changedPages = (c: ChangedFields): Record<FormPage, boolean> => ({
  name: c.name || c.pattern,
  logging: c.kind || c.perSide || c.loadStyle || c.settings,
  muscles: c.muscles || c.equipment || c.level || c.areas,
});
