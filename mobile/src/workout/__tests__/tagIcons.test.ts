import { describe, expect, it } from "@jest/globals";
import { ICON_NAMES } from "../../components/ui/Icon";
import { TAG_ICON, TAGS } from "../setTags";

describe("TAG_ICON", () => {
  it("gives every tag an icon that Icon.tsx draws", () => {
    for (const tag of TAGS) expect(ICON_NAMES).toContain(TAG_ICON[tag]);
  });
});
