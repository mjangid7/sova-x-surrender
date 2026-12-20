/**
 * Relationship rules and habits, each labelled with how strong the evidence behind it is.
 * The labels are deliberately honest: some well-known "rules" (2-2-2-2, the 24-hour rule,
 * the six-second kiss) are practitioner advice, not findings, and the copy says so.
 *
 * Kept free of React Native imports so it can be tested.
 */
import { at } from "../lib/at";
import { dayOffset, daysBetween, today } from "../lib/dates";

export type Evidence = "strong" | "good" | "some" | "practice" | "unproven";

export const evidenceInfo: Record<
  Evidence,
  { label: string; short: string; detail: string; tone: "jade" | "sky" | "gold" | "rose" | "muted" }
> = {
  strong: {
    label: "Strong research",
    short: "Strong",
    detail:
      "Repeated across many studies, including long-term or randomised ones, by more than one team.",
    tone: "jade",
  },
  good: {
    label: "Good research",
    short: "Good",
    detail: "Several solid studies agree, though mostly from one research tradition or lab.",
    tone: "sky",
  },
  some: {
    label: "Some research",
    short: "Some",
    detail: "A few studies point this way, often correlational. Promising, not settled.",
    tone: "gold",
  },
  practice: {
    label: "Practitioner rule",
    short: "Practice",
    detail:
      "Widely used by counsellors and coaches. Built on research ideas, but the exact rule itself hasn't been tested.",
    tone: "rose",
  },
  unproven: {
    label: "Popular, unproven",
    short: "Unproven",
    detail: "Popular advice where studies so far don't back the specific claim. Use it lightly.",
    tone: "muted",
  },
};

export type RuleCategory = "time" | "talk" | "conflict" | "closeness" | "rituals";

export const ruleCategories: { id: RuleCategory; label: string }[] = [
  { id: "time", label: "Time together" },
  { id: "talk", label: "Everyday talk" },
  { id: "conflict", label: "When you disagree" },
  { id: "closeness", label: "Affection" },
  { id: "rituals", label: "Rituals" },
];

/** Moments a tip can be surfaced in, on Today or in the partner chat. */
export type TipContext =
  | "morning"
  | "evening"
  | "weekend"
  | "partner-stressed"
  | "conflict"
  | "good-news"
  | "date-due"
  | "chat";

export interface Rule {
  id: string;
  title: string;
  /** One line, shown in lists. */
  line: string;
  category: RuleCategory;
  evidence: Evidence;
  /** What the research (or lack of it) actually says, in plain words. */
  why: string;
  /** Concrete steps. */
  how: string[];
  /** A small thing to try in the next 24 hours. */
  tryIt: string;
  source: string;
  contexts: TipContext[];
}

export const rules: Rule[] = [
  {
    id: "two-two-two-two",
    title: "The 2-2-2-2 rule",
    line: "2 hours a week, a date every 2 weeks, a getaway every 2 months, a holiday every 2 years",
    category: "time",
    evidence: "practice",
    why: "This exact formula isn't scientifically proven, and nobody has tested these numbers. What it builds on is solid: couples who keep talking, keep sharing new experiences and keep supporting each other tend to stay closer for longer. Treat the numbers as a rhythm to aim for, not a score.",
    how: [
      "2 hours a week of unhurried time, phones away. It can be split into shorter blocks.",
      "A date every 2 weeks, even a walk or chai somewhere new.",
      "A night or weekend away every 2 months, even nearby.",
      "A proper holiday together every 2 years.",
    ],
    tryIt: "Put the next date on your calendar before the week ends.",
    source:
      "Popular online relationship advice; related evidence from Aron et al. 2000 (shared novel activities) and Gottman's research on everyday connection.",
    contexts: ["weekend", "date-due"],
  },
  {
    id: "turn-toward",
    title: "Turn toward bids",
    line: "Notice small bids for attention and respond, even briefly",
    category: "talk",
    evidence: "good",
    why: "A bid is any small reach for attention: \"look at this\", a sigh, a joke. In Gottman's study of newlyweds, couples still married six years later had turned toward each other's bids about 86% of the time; couples who divorced, about 33%.",
    how: [
      "Listen for small bids, not just big conversations.",
      'Respond with something: a look, a question, "tell me".',
      "If you can't engage now, say when you can.",
    ],
    tryIt: "Tonight, put the phone face down the next time your partner starts a sentence.",
    source: "Gottman & Driver; Gottman Institute, newlywed follow-up study.",
    contexts: ["evening", "chat"],
  },
  {
    id: "five-to-one",
    title: "Five good moments for every hard one",
    line: "Keep the positives well ahead of the negatives, especially during conflict",
    category: "conflict",
    evidence: "good",
    why: "In Gottman and Levenson's observation studies, stable couples showed roughly five positive interactions (interest, humour, warmth) for each negative one while disagreeing; couples heading for divorce were closer to one to one. It describes healthy couples rather than being a quota to count.",
    how: [
      'In a disagreement, add warmth: a nod, "that\'s fair", a light touch.',
      "Outside conflict, aim much higher with small kindnesses.",
      "After a criticism, look for chances to repair and appreciate.",
    ],
    tryIt: "Say three specific things you appreciated about today before bed.",
    source: "Gottman & Levenson 1992, 1994; Gottman 1994, What Predicts Divorce.",
    contexts: ["conflict", "evening"],
  },
  {
    id: "four-horsemen",
    title: "Spot the four horsemen",
    line: "Criticism, contempt, defensiveness and stonewalling, and what to do instead",
    category: "conflict",
    evidence: "good",
    why: "Across Gottman's long-term studies, these four patterns, contempt most of all, were among the strongest predictors of later separation. Each has an antidote that couples can practise.",
    how: [
      "Criticism → a gentle start: talk about your feeling and need, not their character.",
      "Contempt → build appreciation; say what you value about them.",
      "Defensiveness → take responsibility for even a small part.",
      "Stonewalling → name that you're flooded and take a real break.",
    ],
    tryIt: 'Next time you hear yourself say "you always", swap it for "I felt… I need…".',
    source: "Gottman & Levenson 2000, Journal of Marriage and Family; Gottman 1994.",
    contexts: ["conflict", "chat"],
  },
  {
    id: "soft-startup",
    title: "Start gently",
    line: "How a hard talk begins usually decides how it ends",
    category: "conflict",
    evidence: "good",
    why: "In Gottman's lab, the first three minutes of a disagreement predicted how the rest went, and harsh openings predicted worse outcomes years later. A soft start describes the situation, your feeling and a positive need, without blame.",
    how: [
      '"I feel… about… and I need…"',
      "Describe what happened, not who they are.",
      "Ask for something positive, not for them to stop being something.",
    ],
    tryIt: 'Write your next request as "I feel…, I need…" before you say it.',
    source: "Gottman, Coan, Carrère & Swanson 1998, Journal of Marriage and the Family.",
    contexts: ["conflict", "chat"],
  },
  {
    id: "repair",
    title: "Repair early and often",
    line: 'A joke, a touch or "can we start again?" mid-argument',
    category: "conflict",
    evidence: "good",
    why: "Every couple fights; what stood out in long-term couples was that repair attempts were made and accepted. Accepting a clumsy repair matters as much as offering one.",
    how: [
      'Keep a few phrases ready: "I\'m sorry, let me try again." "Can we slow down?"',
      "Accept your partner's attempt even if it's awkward.",
      'Agree a signal that means "I want to repair".',
    ],
    tryIt: 'Agree on one phrase that means "let\'s restart" when things heat up.',
    source: "Gottman 1999, The Marriage Clinic; Gottman Institute research summaries.",
    contexts: ["conflict", "chat"],
  },
  {
    id: "take-a-break",
    title: "Take a 20-minute break when flooded",
    line: "When your heart is racing, pause, calm down, then come back",
    category: "conflict",
    evidence: "good",
    why: "When people are physiologically flooded (a racing heart, tunnel vision) they listen and problem-solve worse. Gottman's lab found that a break of at least 20 minutes, spent calming down rather than rehearsing the argument, helped couples resume better.",
    how: [
      "Say \"I'm flooded, I need 20 minutes, I'll come back\".",
      "Do something soothing: walk, breathe, music.",
      "Come back at the time you said.",
    ],
    tryIt: "Agree now, while calm, that either of you can call a 20-minute pause.",
    source: "Gottman 1999; Gottman & Levenson physiology studies.",
    contexts: ["conflict", "partner-stressed", "chat"],
  },
  {
    id: "good-news",
    title: "Celebrate their good news",
    line: "Respond with real enthusiasm and questions, not a shrug",
    category: "talk",
    evidence: "strong",
    why: "Shelly Gable's studies found that how partners respond to good news, with active, curious enthusiasm, predicted trust, intimacy and satisfaction, separately from how they handle conflict. It has been replicated by several teams.",
    how: [
      "Stop what you're doing and look at them.",
      'Ask questions: "How did it feel? What happens next?"',
      "Avoid jumping to the downside or to your own news.",
    ],
    tryIt: 'Ask "what was the best part of your day?" and follow up twice.',
    source: "Gable, Reis, Impett & Asher 2004; Gable, Gonzaga & Strachman 2006 (JPSP).",
    contexts: ["good-news", "evening", "chat"],
  },
  {
    id: "new-together",
    title: "Do new things together",
    line: "Novel, slightly exciting shared activities beat the usual dinner",
    category: "time",
    evidence: "strong",
    why: "In Arthur Aron's experiments, couples who did novel or mildly exciting activities together reported more satisfaction than couples doing pleasant but familiar ones. Many later studies support the idea that sharing new experiences keeps closeness growing.",
    how: [
      "Swap one routine date for something neither of you has done.",
      "Take turns choosing.",
      "Learning something together counts: a class, a cuisine, a route.",
    ],
    tryIt: "Pick one thing neither of you has tried and put it on the next date.",
    source: "Aron, Norman, Aron, McKenna & Heyman 2000, JPSP; Reissman, Aron & Bergen 1993.",
    contexts: ["weekend", "date-due"],
  },
  {
    id: "date-night",
    title: "Protect regular couple time",
    line: "Time for just the two of you, at least every couple of weeks",
    category: "time",
    evidence: "some",
    why: "Survey data link regular couple time with higher satisfaction and lower odds of divorce, but these studies are correlational: happier couples may simply date more. Quality and novelty seem to matter more than the restaurant.",
    how: [
      "Put it on the calendar so it doesn't get squeezed out.",
      "Agree that work and logistics talk waits for another time.",
      "Short and regular beats rare and expensive.",
    ],
    tryIt: "Block a two-hour slot in the next fortnight and name it.",
    source: "Wilcox & Dew 2012, The Date Night Opportunity (National Marriage Project).",
    contexts: ["weekend", "date-due"],
  },
  {
    id: "gratitude",
    title: "Say thank you for small things",
    line: "Notice and name what your partner does, every day",
    category: "rituals",
    evidence: "strong",
    why: 'Sara Algoe\'s research shows that feeling and expressing gratitude to a partner predicts more responsiveness and commitment over time ("find, remind and bind"). Daily diary studies by several teams agree.',
    how: [
      "Be specific: what they did and what it meant.",
      "Thank them for the routine things, not just the big ones.",
      "Say it out loud or send it, not only in your head.",
    ],
    tryIt: "Send one specific thank-you message before lunch.",
    source: "Algoe, Gable & Maisel 2010; Algoe 2012, Social and Personality Psychology Compass.",
    contexts: ["morning", "chat"],
  },
  {
    id: "stress-talk",
    title: "The stress-reducing conversation",
    line: "Twenty minutes to talk about the day's stress outside the relationship",
    category: "talk",
    evidence: "some",
    why: "Couples who help each other cope with outside stress do better over time; Guy Bodenmann's work on dyadic coping is well supported. Gottman's specific 20-minute format, take turns, listen, take their side, is practitioner advice built on that.",
    how: [
      "Take turns, about ten minutes each.",
      "Only stress from outside the relationship.",
      'Don\'t fix unless asked; take their side; say "that makes sense".',
    ],
    tryIt: 'After dinner, ask "what was the hardest part of today?" and just listen.',
    source:
      "Bodenmann 2005, dyadic coping meta-analyses (Falconier et al. 2015); Gottman, The Seven Principles.",
    contexts: ["evening", "partner-stressed", "chat"],
  },
  {
    id: "weekly-checkin",
    title: "A weekly check-in",
    line: "Thirty minutes a week on what went well, what's coming and anything to raise",
    category: "rituals",
    evidence: "some",
    why: 'Structured relationship check-ups have improved satisfaction and intimacy in randomised trials (the Marriage Checkup). A weekly "state of the union" is a lighter, practitioner version of the same idea.',
    how: [
      "Start with appreciations.",
      "Look at the week ahead: plans, load, money.",
      "Raise one issue at most, gently. Save the rest.",
    ],
    tryIt: "Pick a regular slot, like Sunday evening, for a 30-minute check-in.",
    source: "Cordova et al. 2014, JCCP (Marriage Checkup RCT); Gottman, The Science of Trust.",
    contexts: ["weekend"],
  },
  {
    id: "speaker-listener",
    title: "Speaker and listener",
    line: "One speaks, the other summarises, then swap",
    category: "conflict",
    evidence: "strong",
    why: "Structured communication skills taught in programmes like PREP have been tested in many randomised trials. Effects are modest and fade without practice, but they're real, especially for couples who struggle.",
    how: [
      "The speaker talks in short bits about their own view.",
      "The listener sums up what they heard before replying.",
      "Swap. No solving until both feel understood.",
    ],
    tryIt: "In your next disagreement, sum up their point before making yours.",
    source: "Markman et al.; Hawkins et al. 2008 meta-analysis of couple relationship education.",
    contexts: ["conflict", "chat"],
  },
  {
    id: "phones-away",
    title: "Phones away at meals",
    line: "Make shared meals and the first minutes home phone-free",
    category: "talk",
    evidence: "some",
    why: 'Studies of "phubbing" (snubbing a partner for a phone) link it to lower relationship satisfaction and more conflict. Most of these studies are surveys, so the direction isn\'t proven, but the cost of trying is low.',
    how: [
      "A basket or shelf for phones during meals.",
      "Silence notifications for the first 20 minutes at home.",
      "If you must check, say why out loud.",
    ],
    tryIt: "Eat tonight's meal with both phones in another room.",
    source: "Roberts & David 2016, Computers in Human Behavior; later replications.",
    contexts: ["evening"],
  },
  {
    id: "love-maps",
    title: "Keep updating your love map",
    line: "Know their current worries, hopes and small details",
    category: "talk",
    evidence: "practice",
    why: "Gottman found that couples who know each other's inner world in detail cope better with change, like a first baby. The love map exercises themselves are practitioner tools, not tested on their own.",
    how: [
      "Ask open questions, not yes-or-no ones.",
      "Revisit: people's worries and dreams change.",
      "Note little things they mention and bring them up later.",
    ],
    tryIt: 'Ask "what\'s on your mind most this week?" and remember it.',
    source: "Gottman & Silver, The Seven Principles; Shapiro, Gottman & Carrère 2000.",
    contexts: ["evening", "chat"],
  },
  {
    id: "affection",
    title: "Everyday touch",
    line: "Hugs, held hands and a real goodbye kiss",
    category: "closeness",
    evidence: "some",
    why: "Holding a partner's hand reduced the brain's threat response in Jim Coan's experiments, and affectionate touch is linked with lower stress and higher satisfaction. The specific \"six-second kiss\" is a Gottman suggestion, not a tested rule.",
    how: [
      "A real hug when you reunite.",
      "Hold hands on walks or during hard talks.",
      "Try a slower goodbye kiss: six seconds is the Gottman suggestion.",
    ],
    tryIt: "Make tomorrow's goodbye kiss last six seconds.",
    source: "Coan, Schaefer & Davidson 2006, Psychological Science; Gottman Institute.",
    contexts: ["morning", "partner-stressed"],
  },
  {
    id: "daily-twenty",
    title: "Twenty minutes of real talk a day",
    line: "A short daily window to actually catch up",
    category: "rituals",
    evidence: "practice",
    why: 'Daily time to connect is widely recommended, and diary studies show daily responsiveness matters. The "20 minutes" number is a rule of thumb, not a finding.',
    how: [
      "Same time each day: after dinner, on a walk, before sleep.",
      "Not about logistics.",
      "Ask one question, listen to the answer.",
    ],
    tryIt: "Take a 20-minute walk together after dinner.",
    source: "Practitioner advice; responsiveness research by Reis and colleagues.",
    contexts: ["evening"],
  },
  {
    id: "twenty-four-hours",
    title: "The 24-hour rule",
    line: "Wait a day before raising something that stung, then raise it",
    category: "conflict",
    evidence: "practice",
    why: "Waiting until you're calm fits what we know about flooding. The 24 hours is a rule of thumb, and some versions say \"if it still matters tomorrow, bring it up\". It shouldn't become a way of never raising things.",
    how: [
      "Note what happened and how you felt.",
      "Wait until you're calm, usually within a day.",
      "If it still matters, raise it gently.",
    ],
    tryIt: "If something stings today, write it down and decide tomorrow.",
    source: "Practitioner advice; related to flooding research by Gottman.",
    contexts: ["conflict"],
  },
  {
    id: "shared-goals",
    title: "Share goals and meaning",
    line: "Talk about what you're building together, not just the week",
    category: "rituals",
    evidence: "some",
    why: "Couples who feel they're working toward shared goals report more satisfaction and commitment, and supporting each other's personal goals predicts both partners doing better. Most studies are correlational.",
    how: [
      "Once a season, list what you want for the next year.",
      "Name one shared goal and one each.",
      "Ask how you can help the other's goal.",
    ],
    tryIt: 'Ask "what\'s one thing you want for us this year?"',
    source: "Feeney 2007; Overall, Fletcher & Simpson 2010 (partner support for goals).",
    contexts: ["weekend"],
  },
  {
    id: "love-languages",
    title: "Love languages",
    line: "Words, time, gifts, help and touch: a useful prompt, not a type",
    category: "closeness",
    evidence: "unproven",
    why: 'A 2024 review by Impett, Park and Muise found little support for the core claim that matching your partner\'s "language" makes you happier. People were happier when they received any of these. Use it as a menu: offer a balanced mix.',
    how: [
      "Ask what made them feel most cared for this month.",
      "Offer a mix of words, time, help, gifts and touch.",
      "Don't box each other into one language.",
    ],
    tryIt: "Do one thing tonight from the list that you usually skip.",
    source: "Impett, Park & Muise 2024, Current Directions in Psychological Science.",
    contexts: ["chat"],
  },
];

export function ruleById(id: string): Rule | undefined {
  return rules.find((r) => r.id === id);
}

// ---------- The 2-2-2-2 rhythm ----------

export type Cadence = "hours" | "date" | "getaway" | "holiday";

export interface CadenceLog {
  id: string;
  kind: Cadence;
  day: string;
  /** Only for "hours". */
  minutes?: number;
  note?: string;
}

export const cadences: {
  id: Cadence;
  label: string;
  /** Fits under a small ring. */
  short: string;
  every: string;
  /** Days between, for date, getaway and holiday. */
  everyDays: number;
  idea: string;
}[] = [
  {
    id: "hours",
    label: "Quality time",
    short: "Weekly time",
    every: "2 hours a week",
    everyDays: 7,
    idea: "Phones away. A walk, cooking together, a long chai.",
  },
  {
    id: "date",
    label: "Date",
    short: "Date",
    every: "Every 2 weeks",
    everyDays: 14,
    idea: "Somewhere new, even small: a different café or route.",
  },
  {
    id: "getaway",
    label: "Weekend away",
    short: "Getaway",
    every: "Every 2 months",
    everyDays: 61,
    idea: "A night nearby counts. Lonavala, a homestay, a hill.",
  },
  {
    id: "holiday",
    label: "Holiday",
    short: "Holiday",
    every: "Every 2 years",
    everyDays: 730,
    idea: "A proper break, planned together.",
  },
];

export const WEEKLY_MINUTES = 120;

/** Monday of the week containing `day` (YYYY-MM-DD). */
export function weekStart(day: string): string {
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay();
  return dayOffset(-((dow + 6) % 7), day);
}

export interface CadenceStatus {
  id: Cadence;
  /** 0..1: for hours, minutes this week; for others, how far through the window. */
  progress: number;
  last: string | null;
  /** The day the next one is due. */
  due: string;
  /** Days until due; negative when overdue. */
  daysLeft: number;
  done: boolean;
  minutesThisWeek: number;
}

export function cadenceStatus(kind: Cadence, log: CadenceLog[], now = today()): CadenceStatus {
  const spec = cadences.find((c) => c.id === kind);
  const every = spec?.everyDays ?? 7;
  const mine = log
    .filter((l) => l.kind === kind && l.day <= now)
    .sort((a, b) => (a.day < b.day ? 1 : -1));
  const last = mine[0]?.day ?? null;
  if (kind === "hours") {
    const start = weekStart(now);
    const minutes = mine.filter((l) => l.day >= start).reduce((s, l) => s + (l.minutes ?? 0), 0);
    const due = dayOffset(6, start);
    return {
      id: kind,
      progress: Math.min(1, minutes / WEEKLY_MINUTES),
      last,
      due,
      daysLeft: daysBetween(now, due),
      done: minutes >= WEEKLY_MINUTES,
      minutesThisWeek: minutes,
    };
  }
  const due = last ? dayOffset(every, last) : now;
  const daysLeft = daysBetween(now, due);
  return {
    id: kind,
    // Full ring right after one; empties as the window runs out.
    progress: last ? Math.max(0, Math.min(1, daysLeft / every)) : 0,
    last,
    due,
    daysLeft,
    done: daysLeft > 0,
    minutesThisWeek: 0,
  };
}

/** The cadence that most needs attention: whichever is due soonest (this week's hours count once met). */
export function nextDue(log: CadenceLog[], now = today()): CadenceStatus {
  const all = cadences.map((c) => cadenceStatus(c.id, log, now));
  const open = all.filter((s) => !(s.id === "hours" && s.done));
  return at(
    [...(open.length ? open : all)].sort((a, b) => a.daysLeft - b.daysLeft),
    0,
  );
}

export function dueText(s: CadenceStatus): string {
  if (s.id === "hours") {
    const left = Math.max(0, WEEKLY_MINUTES - s.minutesThisWeek);
    if (!left) return "Done for this week";
    return `${formatMinutes(left)} to go · ${s.daysLeft <= 0 ? "week ends today" : `${s.daysLeft} day${s.daysLeft === 1 ? "" : "s"} left`}`;
  }
  if (!s.last) return "Not logged yet";
  if (s.daysLeft < 0) return `Overdue by ${humanDays(-s.daysLeft)}`;
  if (s.daysLeft === 0) return "Due today";
  return `Next in ${humanDays(s.daysLeft)}`;
}

export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}

export function humanDays(days: number): string {
  if (days < 14) return `${days} day${days === 1 ? "" : "s"}`;
  if (days < 60) return `${Math.round(days / 7)} weeks`;
  if (days < 730) return `${Math.round(days / 30)} months`;
  return `${(days / 365).toFixed(1).replace(/\.0$/, "")} years`;
}

/** Sample history so the tracker isn't empty in the preview. */
export function sampleRhythm(now = today()): CadenceLog[] {
  const start = weekStart(now);
  const hours: CadenceLog[] = [
    { id: "h1", kind: "hours", day: start, minutes: 45, note: "Evening walk" },
    { id: "h2", kind: "hours", day: dayOffset(-5, start), minutes: 90, note: "Cooked together" },
    {
      id: "h3",
      kind: "hours",
      day: dayOffset(-3, start),
      minutes: 40,
      note: "Chai on the terrace",
    },
  ];
  if (now !== start)
    hours.push({ id: "h4", kind: "hours", day: now, minutes: 30, note: "Phone-free dinner" });
  return [
    ...hours,
    { id: "d1", kind: "date", day: dayOffset(-12, now), note: "Tried the new Lebanese place" },
    { id: "d0", kind: "date", day: dayOffset(-29, now), note: "Pottery class" },
    { id: "g1", kind: "getaway", day: dayOffset(-52, now), note: "Two nights in Lonavala" },
    { id: "v1", kind: "holiday", day: dayOffset(-430, now), note: "Kerala, ten days" },
  ];
}

// ---------- Contextual tips ----------

export interface TipSignals {
  hour?: number;
  /** 0 = Sunday. */
  weekday?: number;
  partnerStressed?: boolean;
  conflict?: boolean;
  goodNews?: boolean;
  rhythm?: CadenceLog[];
  /** Today, for rotating within a context. */
  day?: string;
}

/**
 * Picks one tip for the moment. Stronger signals win: conflict, then a stressed partner,
 * then good news, then an overdue date, then the time of day. Rotates daily within a context.
 */
export function tipFor(signals: TipSignals): { rule: Rule; reason: string } {
  const day = signals.day ?? today();
  const seed = daysBetween("2026-01-01", day);
  const pick = (ctx: TipContext, reason: string) => {
    const pool = rules.filter((r) => r.contexts.includes(ctx));
    const rule = pool.length
      ? at(pool, ((seed % pool.length) + pool.length) % pool.length)
      : at(rules, 0);
    return { rule, reason };
  };
  if (signals.conflict) return pick("conflict", "Things feel tense");
  if (signals.partnerStressed) return pick("partner-stressed", "Your partner's having a hard day");
  if (signals.goodNews) return pick("good-news", "There's good news to share");
  if (signals.rhythm) {
    const date = cadenceStatus("date", signals.rhythm, day);
    if (date.daysLeft <= 2)
      return pick("date-due", date.daysLeft < 0 ? "Your date is overdue" : "A date is due soon");
  }
  const weekday = signals.weekday ?? new Date(`${day}T00:00:00Z`).getUTCDay();
  if (weekday === 0 || weekday === 6) return pick("weekend", "For the weekend");
  const hour = signals.hour ?? new Date().getHours();
  return hour < 12 ? pick("morning", "For this morning") : pick("evening", "For this evening");
}
