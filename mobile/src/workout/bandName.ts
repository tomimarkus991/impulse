/** A band's stored name: "medium" becomes "medium band"; names that already say band stay as typed. */
export const bandName = (typed: string) => {
  const name = typed.trim();
  if (!name) return name;
  return /\bbands?\b/i.test(name) ? name : `${name} band`;
};

/** True when the form should show the greyed " band" ending after what the user typed. */
export const needsBandSuffix = (typed: string) => bandName(typed) !== typed.trim();
