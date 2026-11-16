import { radius, space } from "@surrender/ui";

export { radius, space };

/**
 * The app's evening palette ("Velvet Dusk", from the research in docs/08-super-app-plan.md):
 * a deep indigo ground, gold for actions, rose for the partner and jade for progress. The
 * website keeps its own light tokens from @surrender/ui. Names match those tokens, so
 * every screen picks up the palette without changes.
 */
export const colors = {
  primary: "#D4AF37",
  primaryDark: "#B8952A",
  accent: "#E8998D",
  ground: "#0F141C",
  surface: "#18202C",
  surfaceRaised: "#222C3B",
  line: "#2A3546",
  text: "#F4EFE9",
  textSecondary: "#A3ADBD",
  /** Text on a gold or rose fill. */
  onPrimary: "#1B1607",
  onAccent: "#3A1F1B",
  aligned: "#7CC6A6",
  alignedBackground: "#1C3A31",
  toDiscuss: "#E9C85A",
  toDiscussBackground: "#3A3218",
  danger: "#E36F5F",
  sky: "#9FB4F0",
  gold: "#D4AF37",
  rose: "#E8998D",
  jade: "#7CC6A6",
  /** Story scene colours. */
  dusk: "#33284A",
  duskDeep: "#241C38",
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
