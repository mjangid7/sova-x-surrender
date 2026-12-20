/**
 * SOVA Teal & Cream design tokens (Q2 rebrand): warm cream ground,
 * deep teal primary, brass accent. Shared by the website and mobile app.
 */
export const colors = {
  primary: "#0E5A5A",
  primaryDark: "#083F42",
  accent: "#D9A441",
  ground: "#FAF3E7",
  surface: "#FFFDF8",
  text: "#17302E",
  textSecondary: "#4E625E",
  aligned: "#0F766E",
  alignedBackground: "#E0F0EA",
  toDiscuss: "#7A4E00",
  toDiscussBackground: "#FBF0D6",
} as const;

export const fonts = {
  heading: { family: "Plus Jakarta Sans", weights: [700, 800] },
  body: { family: "Inter", weights: [400, 500, 600] },
} as const;

/** A 4-point spacing scale, in pixels. */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

/** Corner radii. Cards in the mockups use 14px, sheets and hero cards 20px. */
export const radius = {
  sm: 4,
  md: 14,
  lg: 20,
  pill: 999,
} as const;

/** The mockups are drawn on a 390 x 844 phone. */
export const referenceScreen = { width: 390, height: 844 } as const;

export type ColorToken = keyof typeof colors;

/** The tokens as CSS custom properties, for the website. */
export function cssVariables(): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [name, value] of Object.entries(colors)) {
    vars[`--color-${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`] = value;
  }
  for (const [name, value] of Object.entries(space)) vars[`--space-${name}`] = `${value}px`;
  for (const [name, value] of Object.entries(radius)) vars[`--radius-${name}`] = `${value}px`;
  vars["--font-heading"] = `"${fonts.heading.family}", system-ui, sans-serif`;
  vars["--font-body"] = `"${fonts.body.family}", system-ui, sans-serif`;
  return vars;
}
