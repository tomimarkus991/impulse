import { describe, expect, it } from "@jest/globals";
import { photoType } from "../photoType";

describe("photoType", () => {
  it("accepts JPEG and PNG by MIME type", () => {
    expect(photoType("image/jpeg", "file:///x")).toBe("jpg");
    expect(photoType("image/PNG", "file:///x")).toBe("png");
  });
  it("falls back to the file name when the MIME type is missing", () => {
    expect(photoType(undefined, "file:///a/b.JPEG")).toBe("jpg");
    expect(photoType(null, "file:///a/b.jpg")).toBe("jpg");
    expect(photoType(undefined, "file:///a/b.png")).toBe("png");
  });
  it("rejects other formats", () => {
    expect(photoType("image/heic", "file:///a/b.heic")).toBeNull();
    expect(photoType("image/gif", "file:///a/b.jpg")).toBeNull();
    expect(photoType(undefined, "file:///a/b.webp")).toBeNull();
  });
});
