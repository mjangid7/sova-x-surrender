import { describe, expect, it } from "vitest";
import { displayBirthDate, formatBirthDateInput, parseBirthDate } from "../src/lib/dates";

describe("date of birth input", () => {
  it("adds the dashes as digits are typed", () => {
    expect(formatBirthDateInput("1")).toBe("1");
    expect(formatBirthDateInput("11")).toBe("11");
    expect(formatBirthDateInput("111")).toBe("11-1");
    expect(formatBirthDateInput("1112")).toBe("11-12");
    expect(formatBirthDateInput("11121")).toBe("11-12-1");
    expect(formatBirthDateInput("11121995")).toBe("11-12-1995");
  });

  it("ignores anything that isn't a digit and stops at eight", () => {
    expect(formatBirthDateInput("11/12/1995")).toBe("11-12-1995");
    expect(formatBirthDateInput("11-12-19951")).toBe("11-12-1995");
    // Deleting the trailing dash leaves just the digits.
    expect(formatBirthDateInput("11-12")).toBe("11-12");
    expect(formatBirthDateInput("11-")).toBe("11");
  });

  it("round-trips through the stored form", () => {
    const today = new Date("2026-11-18T00:00:00Z");
    const typed = formatBirthDateInput("11121995");
    const iso = parseBirthDate(typed, today);
    expect(iso).toBe("1995-12-11");
    expect(displayBirthDate(iso ?? "")).toBe(typed);
    expect(parseBirthDate(formatBirthDateInput("31022000"), today)).toBeNull();
    expect(parseBirthDate(formatBirthDateInput("01012030"), today)).toBeNull();
  });
});
