import { describe, expect, it, jest } from "@jest/globals";

jest.mock("expo-sqlite/kv-store", () => require("../../test/kvStoreMock"));

import { Storage } from "../../test/kvStoreMock";
import {
  getLevel,
  getPlace,
  levelText,
  parseLevel,
  parsePlace,
  placeText,
  setLevel,
  setPlace,
} from "../profile";

const place = (v: unknown) => parsePlace(JSON.stringify(v));

describe("parseLevel", () => {
  it("reads the three levels", () => {
    expect(parseLevel("new")).toBe("new");
    expect(parseLevel("some")).toBe("some");
    expect(parseLevel("advanced")).toBe("advanced");
  });
  it("is unset when missing or broken", () => {
    expect(parseLevel(null)).toBeNull();
    expect(parseLevel("pro")).toBeNull();
    expect(parseLevel("")).toBeNull();
  });
});

describe("parsePlace", () => {
  it("is unset when missing, unreadable or an unknown place", () => {
    expect(parsePlace(null)).toBeNull();
    expect(parsePlace("{nope")).toBeNull();
    expect(parsePlace("42")).toBeNull();
    expect(place({ place: "cave", gear: [] })).toBeNull();
  });
  it("keeps no gear for the gym", () => {
    expect(place({ place: "gym", gear: ["bar"] })).toEqual({ place: "gym", gear: [] });
  });
  it("keeps known gear once each, in the chips' order", () => {
    expect(place({ place: "home", gear: ["rings", "bar", "laser", "bar"] })).toEqual({
      place: "home",
      gear: ["bar", "rings"],
    });
    expect(place({ place: "both" })).toEqual({ place: "both", gear: [] });
  });
});

describe("get and set", () => {
  it("round-trips the level and the place", () => {
    setLevel("some");
    expect(getLevel()).toBe("some");
    setPlace({ place: "home", gear: ["dips", "bar"] });
    expect(getPlace()).toEqual({ place: "home", gear: ["bar", "dips"] });
  });
  it("reads a broken saved value as unset", () => {
    Storage.setItemSync("profile.level", "pro");
    Storage.setItemSync("profile.place", "{nope");
    expect(getLevel()).toBeNull();
    expect(getPlace()).toBeNull();
  });
});

describe("Settings text", () => {
  it("names the level, or says it isn't set", () => {
    expect(levelText("new")).toBe("New to this");
    expect(levelText(null)).toBe("Not set");
  });
  it("names the place and the home gear", () => {
    expect(placeText(null)).toBe("Not set");
    expect(placeText({ place: "gym", gear: [] })).toBe("Gym");
    expect(placeText({ place: "home", gear: ["bar", "rings"] })).toBe("Home · Pull-up bar, Rings");
    expect(placeText({ place: "both", gear: [] })).toBe("Gym and home");
  });
});
