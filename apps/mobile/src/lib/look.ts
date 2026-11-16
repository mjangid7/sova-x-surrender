import type { BandId, Stage } from "@surrender/shared/engine";

/**
 * How the app looks and sounds for each age band. The dark evening ground stays the same;
 * the accents, the sky behind Today and Coach, the story scene colours and the words on
 * the main cards change, so the app feels made for the person's age and stage.
 */
export interface Look {
  band: BandId;
  /** The band's name, shown on the stage chip. */
  name: string;
  ages: string;
  accent: string;
  accent2: string;
  /** Text on an accent fill. */
  onAccent: string;
  /** Top, middle and bottom of the hero sky. */
  sky: [string, string, string];
  /** The two people in story scenes. */
  scene: [string, string];
  /** One line under the greeting. */
  line: Record<Stage, string>;
}

export const looks: Record<BandId, Look> = {
  spark: {
    band: "spark",
    name: "Spark",
    ages: "18 to 21",
    accent: "#FF8FA3",
    accent2: "#A78BFA",
    onAccent: "#2A0F18",
    sky: ["#3B1F5C", "#7A3A6E", "#0F141C"],
    scene: ["#FF8FA3", "#A78BFA"],
    line: {
      exploring: "Figuring out who you are comes first. The rest follows.",
      dating: "New feelings, big feelings. Let's make sense of them.",
      settling: "Young and serious about someone. Let's do it with care.",
      committed: "Growing up together is a skill. Here's today's bit.",
    },
  },
  bloom: {
    band: "bloom",
    name: "Bloom",
    ages: "22 to 25",
    accent: "#F6A86B",
    accent2: "#7DD3C0",
    onAccent: "#2B1606",
    sky: ["#1E3B4F", "#9A6A5A", "#0F141C"],
    scene: ["#F6A86B", "#7DD3C0"],
    line: {
      exploring: "New city, new job, new people. Know what you want.",
      dating: "Seeing someone? Build it on purpose, not on autopilot.",
      settling: "Thinking long term. Let's ask the questions that matter.",
      committed: "Early years shape everything. Small habits, big returns.",
    },
  },
  horizon: {
    band: "horizon",
    name: "Horizon",
    ages: "26 to 29",
    accent: "#D4AF37",
    accent2: "#E8998D",
    onAccent: "#1B1607",
    sky: ["#2B2347", "#4A3358", "#0F141C"],
    scene: ["#E8998D", "#D4AF37"],
    line: {
      exploring: "Your timeline is yours. Choose, don't settle.",
      dating: "Is this going somewhere? Let's find out kindly.",
      settling: "Meeting people with intention. Clear eyes, open heart.",
      committed: "Two lives, one home. Let's keep the friendship strong.",
    },
  },
  hearth: {
    band: "hearth",
    name: "Hearth",
    ages: "30 to 34",
    accent: "#E0A458",
    accent2: "#9FB4F0",
    onAccent: "#2A1A05",
    sky: ["#1C2A4A", "#5B4A6A", "#0F141C"],
    scene: ["#E0A458", "#9FB4F0"],
    line: {
      exploring: "You know yourself better now. Use it.",
      dating: "Less time, more clarity. Say what you want early.",
      settling: "Choosing a partner for the long road. Let's be wise.",
      committed: "Busy years. Protect a little time for the two of you.",
    },
  },
  grove: {
    band: "grove",
    name: "Grove",
    ages: "35 to 40",
    accent: "#7CC6A6",
    accent2: "#C9B37E",
    onAccent: "#0E2219",
    sky: ["#16302B", "#4E5A48", "#0F141C"],
    scene: ["#7CC6A6", "#C9B37E"],
    line: {
      exploring: "It is never late to begin again, wiser.",
      dating: "Love with experience. Go slow, go honest.",
      settling: "Building something lasting, on your own terms.",
      committed: "Deep roots need fresh water. Here's today's.",
    },
  },
};

export const stageInfo: Record<
  Stage,
  { label: string; short: string; detail: string; icon: "compass" | "sparkle" | "flower" | "home" }
> = {
  exploring: {
    label: "Exploring",
    short: "Exploring",
    detail: "Single, crushes, apps, figuring out what I want",
    icon: "compass",
  },
  dating: {
    label: "Dating someone",
    short: "Dating",
    detail: "Seeing someone or in a relationship, not settling yet",
    icon: "sparkle",
  },
  settling: {
    label: "Ready to settle",
    short: "Settling",
    detail: "Looking for a life partner, meeting families, or engaged",
    icon: "flower",
  },
  committed: {
    label: "In it for the long run",
    short: "Committed",
    detail: "Long-term relationship, living together or married",
    icon: "home",
  },
};
