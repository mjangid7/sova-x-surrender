import { describe, expect, it } from "vitest";
import { Conflict, emptyMeta, pushWithRetry, reconcile } from "../src/lib/state-sync";

describe("state sync", () => {
  const me = "member-a";

  it("sends this phone's copy when the server has none", () => {
    expect(reconcile({ a: 1 }, emptyMeta, me, { version: 0, data: null })).toEqual({
      kind: "push",
      data: { a: 1 },
      baseVersion: 0,
    });
  });

  it("takes the server's copy on a new phone, or after another member used this one", () => {
    const server = { version: 4, data: { a: 2 } };
    expect(reconcile({ a: 1 }, emptyMeta, me, server)).toMatchObject({ kind: "adopt", version: 4 });
    expect(reconcile({ a: 1 }, { member: "b", version: 9, dirty: true }, me, server)).toMatchObject(
      {
        kind: "adopt",
        data: { a: 2 },
      },
    );
    // Another member's data never goes up to this account, even when the server is empty.
    expect(
      reconcile({ secret: 1 }, { member: "b", version: 3, dirty: true }, me, {
        version: 0,
        data: null,
      }),
    ).toEqual({ kind: "adopt", data: {}, version: 0 });
  });

  it("takes a newer server copy when this phone has nothing unsent", () => {
    expect(
      reconcile({ a: 1 }, { member: me, version: 2, dirty: false }, me, {
        version: 3,
        data: { a: 3 },
      }),
    ).toEqual({ kind: "adopt", data: { a: 3 }, version: 3 });
    expect(
      reconcile({ a: 1 }, { member: me, version: 3, dirty: false }, me, {
        version: 3,
        data: { a: 1 },
      }),
    ).toEqual({ kind: "none" });
  });

  it("lays unsent changes over the server's copy", () => {
    expect(
      reconcile({ a: 1 }, { member: me, version: 2, dirty: true }, me, {
        version: 5,
        data: { a: 0, b: 2 },
      }),
    ).toEqual({ kind: "push", data: { a: 1, b: 2 }, baseVersion: 5 });
  });

  it("merges and saves again once when a save conflicts", async () => {
    const calls: [unknown, number][] = [];
    const remote = {
      put: async (data: Record<string, unknown>, base: number) => {
        calls.push([data, base]);
        if (calls.length === 1) throw new Conflict({ version: 7, data: { other: true, a: 0 } });
        return base + 1;
      },
    };
    const saved = await pushWithRetry(remote, { a: 1 }, 6);
    expect(saved).toEqual({ version: 8, data: { other: true, a: 1 } });
    expect(calls[1]).toEqual([{ other: true, a: 1 }, 7]);
  });
});
