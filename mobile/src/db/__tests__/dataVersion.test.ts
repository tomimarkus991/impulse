import { describe, expect, it, jest } from "@jest/globals";
import { bumpDataVersion, cachedUntilChange } from "../dataVersion";

describe("cachedUntilChange", () => {
  it("shares one load between callers until the data changes", async () => {
    const load = jest.fn(async () => ["row"]);
    const cached = cachedUntilChange(load);

    const [a, b] = await Promise.all([cached(), cached()]);
    expect(await cached()).toBe(a);
    expect(b).toBe(a);
    expect(load).toHaveBeenCalledTimes(1);

    bumpDataVersion();
    expect(await cached()).not.toBe(a);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("loads again after a failed load", async () => {
    let fail = true;
    const load = jest.fn(async () => {
      if (fail) throw new Error("db busy");
      return 1;
    });
    const cached = cachedUntilChange(load);

    await expect(cached()).rejects.toThrow("db busy");
    fail = false;
    expect(await cached()).toBe(1);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("runs a query builder once, though awaiting one runs it again each time", async () => {
    // A drizzle select is a thenable that queries on every await
    const run = jest.fn(async () => [{ id: "a" }]);
    const builder = {
      then: (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) => run().then(ok, bad),
    };
    const cached = cachedUntilChange(() => builder as unknown as Promise<{ id: string }[]>);

    const a = await cached();
    expect(await cached()).toBe(a);
    expect(run).toHaveBeenCalledTimes(1);
  });
});
