import { describe, expect, it } from "@jest/globals";
import { joinRest, splitRest } from "../restInput";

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
