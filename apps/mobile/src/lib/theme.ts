import { radius, space } from "@sova/ui";

export { radius, space };

/**
 * SOVA Teal & Cream palette (Q2 rebrand), matching @sova/ui tokens: warm cream
 * ground, deep teal primary, brass accent. Extra keys (surfaceRaised, line,
 * onPrimary, sky, gold, rose, jade, dusk) are mobile-only scene/partner colours
 * kept in the same family. Names match the ui tokens, so screens pick up the
 * palette without changes.
 */
export const colors = {
  primary: "#0E5A5A",
  primaryDark: "#083F42",
  accent: "#D9A441",
  ground: "#FAF3E7",
  surface: "#FFFDF8",
  surfaceRaised: "#FFFFFF",
  line: "#E7DCC8",
  text: "#17302E",
  textSecondary: "#4E625E",
  /** Text on a teal or brass fill. */
  onPrimary: "#FFFDF8",
  onAccent: "#3A2A07",
  aligned: "#0F766E",
  alignedBackground: "#E0F0EA",
  toDiscuss: "#7A4E00",
  toDiscussBackground: "#FBF0D6",
  danger: "#B3402E",
  sky: "#5B7FA6",
  gold: "#D9A441",
  rose: "#C96F5A",
  jade: "#0F766E",
  /** Story scene colours. */
  dusk: "#14532D",
  duskDeep: "#083F42",
} as const;

/** Font family names as loaded in the root layout. Text scales with the phone setting. */
export const font = {
  heading: "PlusJakartaSans_800ExtraBold",
  headingBold: "PlusJakartaSans_700Bold",
  body: "Inter_400Regular",
  bodyMedium: "Inter_500Medium",
  bodySemibold: "Inter_600SemiBold",
  /** A reading serif for questions and stories. */
  serif: "Fraunces_500Medium",
} as const;
