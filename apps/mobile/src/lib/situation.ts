import type { Href } from "expo-router";
import type { Situation } from "@surrender/shared/engine";
import type { IconName } from "@/components/icons";

/**
 * The "Where are you right now?" options. Each one picks its own questions, stories, guides,
 * check-up and help, on top of the generic items for its stage (situationStage in the engine).
 */
export interface SituationInfo {
  label: string;
  short: string;
  detail: string;
  icon: IconName;
  /** One line under the greeting on Today. */
  line: string;
  /** What the app focuses on for this situation, shown on the check-in. */
  focus: string;
}

export const situationGroups: { title: string; items: Situation[] }[] = [
  { title: "Single", items: ["single", "looking", "matchmaking"] },
  { title: "With someone", items: ["dating", "relationship", "complicated"] },
  { title: "Committed", items: ["engaged", "married"] },
  { title: "Starting again", items: ["separated", "divorced", "widowed"] },
];

export const situationInfo: Record<Situation, SituationInfo> = {
  single: {
    label: "Single, not looking",
    short: "Single",
    detail: "Happy on my own for now, or not ready to look",
    icon: "sun",
    line: "A full life on your own terms. Love can wait for a good reason.",
    focus: "Your own life, friends, family pressure and knowing what you want",
  },
  looking: {
    label: "Single and looking",
    short: "Looking",
    detail: "Apps, friends, meeting new people",
    icon: "compass",
    line: "Meet people with clear eyes and an open heart.",
    focus: "Dating apps, first dates, safety, rejection and choosing well",
  },
  matchmaking: {
    label: "Ready to marry",
    short: "Matchmaking",
    detail: "Introductions, families, meeting matches",
    icon: "family",
    line: "A big choice. Let's ask the questions that matter.",
    focus: "Meeting matches, questions to ask, family expectations and saying no",
  },
  dating: {
    label: "Dating someone",
    short: "Dating",
    detail: "Seeing someone, early days",
    icon: "sparkle",
    line: "New feelings, real questions. Build it on purpose.",
    focus: "Getting to know each other, 'what are we', boundaries and attachment",
  },
  relationship: {
    label: "In a relationship",
    short: "Together",
    detail: "Steady and committed, not engaged",
    icon: "heart",
    line: "Keep the friendship strong and talk about where it's going.",
    focus: "The future, recurring fights, families and keeping it fresh",
  },
  complicated: {
    label: "It's complicated",
    short: "Complicated",
    detail: "On and off, a situationship, or on a break",
    icon: "wind",
    line: "You deserve clarity. Let's get some.",
    focus: "Clarity, asking for what you need and knowing when to step back",
  },
  engaged: {
    label: "Engaged",
    short: "Engaged",
    detail: "Planning the wedding and the life after",
    icon: "flower",
    line: "Plan the marriage, not just the wedding.",
    focus: "Money, families, home, children and how you'll handle conflict",
  },
  married: {
    label: "Married",
    short: "Married",
    detail: "Married, with or without children",
    icon: "home",
    line: "Small daily habits keep a marriage close.",
    focus: "Closeness, fair sharing at home, in-laws, intimacy and parenting",
  },
  separated: {
    label: "Separated",
    short: "Separated",
    detail: "Living apart, not sure what's next",
    icon: "scale",
    line: "One step at a time. Your safety and peace come first.",
    focus: "Safety, deciding calmly, money, children and support",
  },
  divorced: {
    label: "Divorced",
    short: "Divorced",
    detail: "Rebuilding after a marriage ended",
    icon: "sprout",
    line: "Starting over isn't starting from zero.",
    focus: "Recovery, self-kindness, co-parenting, family and dating again",
  },
  widowed: {
    label: "Widowed",
    short: "Widowed",
    detail: "Living with the loss of a partner",
    icon: "moon",
    line: "There's no timetable for grief. Go gently today.",
    focus: "Grief at your own pace, support, family customs and your own life",
  },
};

export interface HelpLine {
  label: string;
  detail: string;
  /** A phone number to show; the member dials it themselves. */
  number?: string;
  href?: Href;
}

const counsellor: HelpLine = {
  label: "Find a counsellor",
  detail: "Couples and individual counsellors near you",
  href: "/coach/counsellors",
};
const teleManas: HelpLine = {
  label: "Tele-MANAS",
  detail: "Free mental health support, any time, in many languages",
  number: "14416",
};

/** A tool written for one situation, shown in the same slot on the "For you" card. */
export const situationTool: Partial<
  Record<Situation, { label: string; detail: string; href: Href; icon: IconName }>
> = {
  complicated: {
    label: "Untangle it",
    detail: "Eight questions to see clearly what's complicated, and what to do",
    href: "/untangle",
    icon: "compass",
  },
};

/** Where to get help beyond the app, for the situations that most often need it. */
export const situationHelp: Partial<Record<Situation, HelpLine[]>> = {
  separated: [
    {
      label: "Women's helpline",
      detail: "If you feel unsafe at home or are being controlled",
      number: "181",
    },
    {
      label: "Free legal aid (NALSA)",
      detail: "Advice on separation, maintenance, custody",
      number: "15100",
    },
    teleManas,
    counsellor,
  ],
  divorced: [
    {
      label: "Free legal aid (NALSA)",
      detail: "Custody, maintenance and property questions",
      number: "15100",
    },
    teleManas,
    counsellor,
  ],
  widowed: [teleManas, counsellor],
  complicated: [counsellor],
};
