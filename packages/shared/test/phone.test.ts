import { describe, expect, it } from "vitest";
import { displayIndianMobile, isLoginCode, normaliseIndianMobile } from "../src/index";

describe("normaliseIndianMobile", () => {
  it.each([
    ["9876543210", "+919876543210"],
    ["98765 43210", "+919876543210"],
    ["+91 98765-43210", "+919876543210"],
    ["919876543210", "+919876543210"],
    ["09876543210", "+919876543210"],
    ["0091 9876543210", "+919876543210"],
  ])("accepts %s", (input, expected) => {
    expect(normaliseIndianMobile(input)).toBe(expected);
  });

  it.each(["5876543210", "987654321", "+14155550100", "abcdefghij", ""])("refuses %s", (input) => {
    expect(normaliseIndianMobile(input)).toBeNull();
  });
});

describe("display and codes", () => {
  it("formats for screens", () => {
    expect(displayIndianMobile("+919876543210")).toBe("+91 98765 43210");
  });
  it("checks six-digit codes", () => {
    expect(isLoginCode("123456")).toBe(true);
    expect(isLoginCode("12345")).toBe(false);
    expect(isLoginCode("12345a")).toBe(false);
  });
});
