import { describe, expect, it } from "@jest/globals";
import { READINESS, readinessFace, showReadiness } from "../readiness";

const fresh = { status: "active", readiness: null };

describe("showReadiness", () => {
  it("shows on a new active workout", () => {
    expect(showReadiness(fresh, { loggedSets: 0, dismissed: false })).toBe(true);
  });
  it("hides after a face, after ×, or once a set is logged", () => {
    expect(showReadiness({ ...fresh, readiness: 4 }, { loggedSets: 0, dismissed: false })).toBe(
      false
    );
    expect(showReadiness(fresh, { loggedSets: 0, dismissed: true })).toBe(false);
    expect(showReadiness(fresh, { loggedSets: 1, dismissed: false })).toBe(false);
  });
  it("never shows on a finished workout", () => {
    expect(
      showReadiness({ ...fresh, status: "finished" }, { loggedSets: 0, dismissed: false })
    ).toBe(false);
  });
});

describe("faces", () => {
  it("has five, Wrecked to Great", () => {
    expect(READINESS.map(r => r.face)).toEqual(["😫", "😕", "😐", "🙂", "💪"]);
    expect(READINESS[0].label).toBe("Wrecked");
    expect(READINESS[4].label).toBe("Great");
    expect(readinessFace(4)).toBe("🙂");
    expect(readinessFace(null)).toBeNull();
  });
});
