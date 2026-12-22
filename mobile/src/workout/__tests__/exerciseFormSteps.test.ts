import { describe, expect, it } from "@jest/globals";
import { canGoOn, changedPages, pageAfter, pageBefore, PAGES } from "../exerciseFormSteps";

const none = {
  name: false,
  kind: false,
  perSide: false,
  loadStyle: false,
  pattern: false,
  areas: false,
  muscles: false,
  equipment: false,
  level: false,
  settings: false,
};

describe("exercise form pages", () => {
  it("goes name, logging, muscles", () => {
    expect(PAGES).toEqual(["name", "logging", "muscles"]);
    expect(pageAfter("name")).toBe("logging");
    expect(pageAfter("logging")).toBe("muscles");
    expect(pageAfter("muscles")).toBeNull();
    expect(pageBefore("muscles")).toBe("logging");
    expect(pageBefore("logging")).toBe("name");
    expect(pageBefore("name")).toBeNull();
  });

  it("needs a name and a pattern to leave page 1", () => {
    expect(canGoOn("name", { name: "", pattern: "vertical_push" })).toBe(false);
    expect(canGoOn("name", { name: "   ", pattern: "vertical_push" })).toBe(false);
    expect(canGoOn("name", { name: "Ring dip", pattern: null })).toBe(false);
    expect(canGoOn("name", { name: "Ring dip", pattern: "vertical_push" })).toBe(true);
    // The later pages always have values
    expect(canGoOn("logging", { name: "", pattern: null })).toBe(true);
    expect(canGoOn("muscles", { name: "", pattern: null })).toBe(true);
  });

  it("marks the tab whose page has a change", () => {
    expect(changedPages(none)).toEqual({ name: false, logging: false, muscles: false });
    expect(changedPages({ ...none, pattern: true })).toEqual({
      name: true,
      logging: false,
      muscles: false,
    });
    expect(changedPages({ ...none, perSide: true }).logging).toBe(true);
    expect(changedPages({ ...none, loadStyle: true }).logging).toBe(true);
    expect(changedPages({ ...none, kind: true }).logging).toBe(true);
    expect(changedPages({ ...none, settings: true }).logging).toBe(true);
    expect(changedPages({ ...none, name: true }).name).toBe(true);
    for (const k of ["areas", "muscles", "equipment", "level"] as const)
      expect(changedPages({ ...none, [k]: true }).muscles).toBe(true);
  });
});
