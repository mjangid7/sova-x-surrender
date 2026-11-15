import { describe, expect, it } from "vitest";
import { randomCode, sign, verify } from "../lib/codes";

describe("signed values", () => {
  it("round-trips and rejects tampering", () => {
    const signed = sign("abc", "secret-secret-secret");
    expect(verify(signed, "secret-secret-secret")).toBe("abc");
    expect(verify(signed.replace("abc", "abd"), "secret-secret-secret")).toBeNull();
    expect(verify(signed, "another-secret-value")).toBeNull();
    expect(verify(undefined, "secret-secret-secret")).toBeNull();
  });

  it("makes URL-safe codes", () => {
    expect(randomCode()).toMatch(/^[A-Za-z0-9_-]{12}$/);
  });
});
