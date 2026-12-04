import { describe, expect, it } from "@jest/globals";
import { joinRest, splitRest, tidyRest } from "../restInput";

describe("splitRest", () => {
  it("splits seconds into minutes and seconds", () => {
    expect(splitRest(90)).toEqual({ min: "1", sec: "30" });
    expect(splitRest(180)).toEqual({ min: "3", sec: "0" });
    expect(splitRest(45)).toEqual({ min: "0", sec: "45" });
  });
  it("leaves both fields empty for no rest", () => {
    expect(splitRest(null)).toEqual({ min: "", sec: "" });
  });
});

describe("joinRest", () => {
  it("joins minutes and seconds", () => {
    expect(joinRest("1", "30")).toBe(90);
    expect(joinRest("2", "")).toBe(120);
    expect(joinRest("", "45")).toBe(45);
  });
  it("returns null when both are empty", () => {
    expect(joinRest("", " ")).toBeNull();
  });
  it("caps seconds at 59 and ignores junk", () => {
    expect(joinRest("1", "75")).toBe(119);
    expect(joinRest("abc", "")).toBeNull();
  });
});

describe("tidyRest", () => {
  it("keeps an empty seconds field empty after minutes are typed", () => {
    expect(tidyRest("5", "")).toEqual({ min: "5", sec: "" });
    expect(tidyRest("", "30")).toEqual({ min: "", sec: "30" });
  });
  it("caps seconds and drops junk", () => {
    expect(tidyRest("1", "75")).toEqual({ min: "1", sec: "59" });
    expect(tidyRest("abc", " ")).toEqual({ min: "", sec: "" });
  });
});
