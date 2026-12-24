import { describe, expect, it } from "@jest/globals";
import { ApiError, NetworkError } from "../../api/client";
import type { SelectTemplateItem } from "../../db/types";
import { codeFromInput, previewSections, receiveFailure, unmatchedNote } from "../receive";
import { ShareError } from "../share";

describe("codeFromInput", () => {
  it("reads a typed code, ignoring case, spaces and dashes", () => {
    expect(codeFromInput("k7mq2xh9ptwe")).toBe("k7mq2xh9ptwe");
    expect(codeFromInput(" K7MQ 2XH9-PTWE ")).toBe("k7mq2xh9ptwe");
  });

  it("reads the code from a pasted link or message", () => {
    expect(codeFromInput("https://alber.ee/api/v1/s/k7mq2xh9ptwe")).toBe("k7mq2xh9ptwe");
    expect(codeFromInput("project-impulse://share/k7mq2xh9ptwe")).toBe("k7mq2xh9ptwe");
    expect(
      codeFromInput("Upper A, a workout from Tomi\nhttps://alber.ee/api/v1/s/k7mq2xh9ptwe")
    ).toBe("k7mq2xh9ptwe");
  });

  it("returns null for anything that isn't a code", () => {
    expect(codeFromInput("")).toBeNull();
    expect(codeFromInput("hello")).toBeNull();
    // 0, o, 1, l and i are never in a code
    expect(codeFromInput("k7mq2xh9ptw0")).toBeNull();
  });
});

describe("receiveFailure", () => {
  it("says the link doesn't work for an unknown code", () => {
    expect(receiveFailure(new ApiError(404, "Shared workout not found"))).toEqual({
      icon: "unlink",
      title: "This link doesn't work",
      body: "The workout may have been removed, or the code has a typo. Ask the sender for a new link.",
      retry: false,
    });
  });

  it("offers a retry when offline", () => {
    expect(receiveFailure(new NetworkError("x"))).toMatchObject({
      title: "You're offline",
      retry: true,
    });
  });

  it("asks for an update when the format is newer", () => {
    expect(
      receiveFailure(
        new ShareError("This workout needs a newer Impulse. Update the app and try again")
      )
    ).toEqual({
      icon: "warning",
      title: "Update Impulse to add this workout",
      body: "It was sent from a newer version of the app.",
      retry: false,
    });
  });

  it("says the workout can't be read for any other broken package", () => {
    expect(receiveFailure(new ShareError("Exercise row 1 has no sets"))).toMatchObject({
      title: "This workout can't be added",
      retry: false,
    });
  });

  it("offers a retry for a server error", () => {
    expect(receiveFailure(new ApiError(500, "Boom"))).toMatchObject({ retry: true });
  });
});

const row = (id: string, section: string, position: number) =>
  ({ id, section, position }) as SelectTemplateItem;

describe("previewSections", () => {
  it("groups rows by section in the app's order, keeping each section's row order", () => {
    const sections = previewSections([
      row("m2", "main", 3),
      row("a1", "accessory", 4),
      row("w1", "warmup", 0),
      row("m1", "main", 1),
    ]);
    expect(sections.map(s => [s.section, s.label, s.items.map(i => i.id)])).toEqual([
      ["warmup", "Warm-up", ["w1"]],
      ["main", "Main", ["m1", "m2"]],
      ["accessory", "Accessory", ["a1"]],
    ]);
  });

  it("leaves out empty sections", () => {
    expect(previewSections([row("m1", "main", 0)]).map(s => s.section)).toEqual(["main"]);
  });
});

describe("unmatchedNote", () => {
  const band = (name: string, strength: string) => ({
    ref: name,
    name,
    strength,
    brand: null,
    color: "#000",
    assistKg: null,
    assistKgMax: null,
  });

  it("is null when every band matched", () => {
    expect(unmatchedNote([])).toBeNull();
  });

  it("names each missing band and its strength", () => {
    expect(unmatchedNote([band("Black", "extra_heavy")])).toBe(
      "You have no extra heavy band like Black. Those sets start from your last bands; pick one when you train."
    );
    expect(unmatchedNote([band("Black", "extra_heavy"), band("Red", "heavy")])).toBe(
      "You have no extra heavy band like Black, or heavy band like Red. Those sets start from your last bands; pick one when you train."
    );
  });
});
