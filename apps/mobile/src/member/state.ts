/**
 * The member's own state: what they set up and did in Me/Learn/Coach (gender,
 * situation, check-ups, saved stories, rituals…). Promoted out of the old preview
 * store (kill-list PR C): it mounts in every build, including store builds, and
 * contains no sample data. Defaults are empty; nothing is seeded.
 */
import type { Situation, Stage, Story as EngineStory } from "@surrender/shared/engine";
import type { Gender } from "@/learn/growth";
import type { NeedId } from "@/learn/insight";
import type { Kind as UntangleKind } from "@/learn/untangle";
import type { CadenceLog } from "../lib/rules";
import { today } from "../lib/dates";
import type { Person, StruggleId, Visit } from "./content";

export interface EmotionEntry {
  id: string;
  day: string;
  emotion: string;
  feeling: string;
  want: string;
}
export interface Review {
  day: string;
  roles: Record<string, number>;
  note: string;
}

export interface MemberState {
  version: number;
  ritualsDone: Record<string, string[]>;
  practiceDays: string[];
  restDaysUsed: number;
  wisdomSaved: string[];
  reviews: Review[];
  myMood: { emoji: string; label: string; at: string } | null;
  goal: { target: string; start: string; answers: Record<string, boolean> } | null;
  emotions: EmotionEntry[];
  path: { struggle: StruggleId; start: string; done: number[] } | null;
  direction: { values: string[]; northStar: string; identity: string; action: string };
  people: Person[];
  visits: Visit[];
  cycle: {
    on: boolean;
    start: string;
    length: number;
    symptoms: Record<string, string[]>;
    share: { phase: boolean; cues: boolean; symptoms: boolean };
  };
  ratings: Record<string, number>;
  /** Coach › Learn: stories finished and practised. */
  storiesRead: string[];
  practiced: string[];
  /** The love profile questionnaire. */
  profile: { answers: Record<string, string | number>; shared: boolean } | null;
  /**
   * Where the member is in life, from the stage check-in. `age` overrides the age from the
   * date of birth (useful for trying the app at another age). Asked again every 30 days.
   */
  lifeStage: {
    stage: Stage;
    age: number | null;
    askedAt: string;
    /** The exact situation picked; older saves only have the stage. */
    situation?: Situation;
    /** Has children: adds parenting and co-parenting items. */
    kids?: boolean;
  } | null;
  /** Engine questions answered privately, by question id. */
  reflections: Record<string, { text: string; at: string }>;
  /** Engine guides saved for later. */
  guidesSaved: string[];
  /** Guide steps the member said they would try, by guide id. */
  guideSteps: Record<string, number[]>;
  /** Today's three: check-in, question and story done on `day`. */
  daily: { day: string; done: ("checkin" | "question" | "story")[] } | null;
  /** The 2-2-2-2 rhythm log; null until the member logs something (sample history shows). */
  rhythm: CadenceLog[] | null;
  /** Relationship rules the member said they would try. */
  rulesTried: string[];
  /**
   * Man or woman, from onboarding, the stage check-in or settings; null when not given.
   * It adds lessons, tips and a gentle lean in the feed on top of the shared content.
   */
  gender: Gender | null;
  /** Growth lessons the member said they'd try. */
  growthTried: string[];
  /** Private answers to growth lesson questions, by lesson id. */
  growthNotes: Record<string, { text: string; at: string }>;
  /** Monthly check-ups by situation: when, and the score for each question. */
  checkups: Partial<Record<Situation, { at: string; answers: Record<string, number> }>>;
  /** AI help: paused by the member, and signals before this day forgotten. */
  aiPaused: boolean;
  aiForgotAt: string | null;
  /** One-tap quick checks the coach asked, with the answer (2 fine … 0 needs care). */
  quickChecks: { day: string; need: NeedId; score: number }[];
  /** Answers to follow-up questions the coach wrote, by question id. */
  followUpAnswers: Record<string, { text: string; at: string }>;
  /** Nudge notifications turned off. */
  nudgesOff: boolean;
  /** The last "Untangle it" check: what kind of complicated, and the answers. */
  untangle: { at: string; kind: UntangleKind; answers: Record<string, number> } | null;
  /** Stories the coach agent wrote for this member, kept so they can be read again. */
  aiStories: EngineStory[];
}

export function initialMemberState(): MemberState {
  return {
    version: 2,
    ritualsDone: {},
    practiceDays: [],
    restDaysUsed: 0,
    wisdomSaved: [],
    reviews: [],
    myMood: null,
    goal: null,
    emotions: [],
    path: null,
    direction: { values: [], northStar: "", identity: "", action: "" },
    people: [],
    visits: [],
    cycle: {
      on: false,
      start: today(),
      length: 28,
      symptoms: {},
      share: { phase: false, cues: false, symptoms: false },
    },
    ratings: {},
    storiesRead: [],
    practiced: [],
    profile: null,
    lifeStage: null,
    reflections: {},
    guidesSaved: [],
    guideSteps: {},
    daily: null,
    rhythm: null,
    rulesTried: [],
    gender: null,
    growthTried: [],
    growthNotes: {},
    checkups: {},
    aiPaused: false,
    aiForgotAt: null,
    quickChecks: [],
    followUpAnswers: {},
    nudgesOff: false,
    untangle: null,
    aiStories: [],
  };
}

/**
 * Merges a saved document (device storage or the encrypted /me/state copy) over
 * empty defaults, keeping only known member fields. Older saves (version 1, from
 * the preview store) also carry sample-derived fields — vault/dates/circles,
 * question answers, deck, landscape, memoryHidden, hardDaySent — which are
 * dropped here so they are neither kept nor synced again.
 */
export function sanitizeMemberState(raw: unknown): MemberState {
  const base = initialMemberState();
  if (!raw || typeof raw !== "object") return base;
  const doc = raw as Record<string, unknown>;
  const out = { ...base } as Record<string, unknown>;
  for (const key of Object.keys(base)) {
    if (key !== "version" && key in doc) out[key] = doc[key];
  }
  return out as unknown as MemberState;
}
