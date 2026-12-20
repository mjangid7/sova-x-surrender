import { describe, expect, it } from "vitest";
import { colors, cssVariables } from "../src/index";

/** WCAG relative luminance contrast ratio between two hex colours. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe("tokens", () => {
  it("are all six-digit hex colours", () => {
    for (const value of Object.values(colors)) expect(value).toMatch(/^#[0-9A-F]{6}$/);
  });

  it("meet WCAG AA contrast for text pairs used in the mockups", () => {
    expect(contrast(colors.text, colors.ground)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.textSecondary, colors.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.surface, colors.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.aligned, colors.alignedBackground)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.toDiscuss, colors.toDiscussBackground)).toBeGreaterThanOrEqual(4.5);
  });

  it("export CSS variables in kebab case", () => {
    const vars = cssVariables();
    expect(vars["--color-primary-dark"]).toBe("#5E1730");
    expect(vars["--space-lg"]).toBe("16px");
  });
});
