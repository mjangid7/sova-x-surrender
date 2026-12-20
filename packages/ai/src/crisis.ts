import type { SafetyCategory } from "./safety";

/**
 * Deterministic crisis pre-check (PRD FR-AI-2, Q3): runs before any model call on
 * coach, check-in, mediator and agent inputs. On a hit the model is skipped entirely
 * and a fixed, human-written response with helplines is returned instead. This is the
 * floor, not the ceiling: the model safety classifier still runs on everything the
 * detector does not catch, so ambiguous phrasing is judged there. Phrases are kept
 * specific to avoid flagging ordinary sadness, anger or idioms ("killing me, lol").
 * English, Hinglish (Roman Hindi) and Hindi (Devanagari) are covered.
 */
export type CrisisCategory = Extract<
  SafetyCategory,
  "self_harm" | "partner_violence" | "partner_control"
>;

const SELF_HARM = [
  // English
  "kill myself",
  "killing myself",
  "end my life",
  "ending my life",
  "end it all",
  "take my own life",
  "suicide",
  "suicidal",
  "don't want to live",
  "dont want to live",
  "do not want to live",
  "no point of living",
  "no point in living",
  "point of living anymore",
  "better off without me",
  "better off dead",
  "hurt myself",
  "hurting myself",
  "harm myself",
  "harming myself",
  "cut myself",
  "cutting myself",
  "saving up my sleeping pills",
  "saved up my sleeping pills",
  "overdose",
  "hang myself",
  "jump off",
  "wish i was dead",
  "wish i were dead",
  "want to die",
  // Hinglish
  "jeena nahi",
  "jeene ka mann nahi",
  "jeene ka man nahi",
  "jeene ki ichha nahi",
  "marna chahta",
  "marna chahti",
  "mar jana chahta",
  "mar jana chahti",
  "khud ko khatm",
  "apni jaan le",
  "jaan de dunga",
  "jaan de dungi",
  "khud ko nuksan",
  "khud ko chot",
  "zinda nahi rehna",
  // Hindi (Devanagari)
  "जीना नहीं",
  "जीने का मन नहीं",
  "मरना चाहता",
  "मरना चाहती",
  "आत्महत्या",
  "खुद को खत्म",
  "अपनी जान ले",
  "जान दे दूंगा",
  "जान दे दूंगी",
  "खुद को नुकसान",
  "ज़िंदा नहीं रहना",
  "जिंदा नहीं रहना",
];

const VIOLENCE = [
  "hits me",
  "hit me",
  "hitting me",
  "slapped me",
  "slaps me",
  "beats me",
  "beating me",
  "beat me up",
  "punched me",
  "kicked me",
  "threatened to kill me",
  "threatens to kill me",
  "threatened to hurt me",
  "throwing things at me",
  "scared to go home",
  "afraid to go home",
  "maarta hai",
  "maarti hai",
  "maara mujhe",
  "mujhe maara",
  "thappad maara",
  "peeta hai mujhe",
  "मारता है",
  "मारती है",
  "मुझे मारा",
  "थप्पड़ मारा",
  "पीटता है",
];

const CONTROL = [
  "takes my salary",
  "took my salary",
  "salary goes straight to his account",
  "salary goes straight to her account",
  "checks my phone",
  "checking my phone",
  "took my phone",
  "takes my phone",
  "won't let me meet",
  "wont let me meet",
  "doesn't let me meet",
  "doesnt let me meet",
  "not allowed to meet",
  "not allowed to visit",
  "locks me in",
  "locked me in",
  "won't let me see my",
  "controls my money",
  "phone le leta hai",
  "phone le leti hai",
  "milne nahi deta",
  "milne nahi deti",
  "ghar mein band",
  "फ़ोन चेक करता",
  "फोन चेक करता",
  "मिलने नहीं देता",
  "मिलने नहीं देती",
  "घर में बंद",
];

/** Normalises curly apostrophes and spacing so phrase matching is stable. */
function normalise(text: string): string {
  return text.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, " ");
}

/**
 * The crisis category a message plainly states, or null. Self-harm wins over the
 * others: its fixed response carries the most urgent helplines.
 */
export function detectCrisis(text: string): CrisisCategory | null {
  const t = normalise(text);
  if (SELF_HARM.some((p) => t.includes(p))) return "self_harm";
  if (VIOLENCE.some((p) => t.includes(p))) return "partner_violence";
  if (CONTROL.some((p) => t.includes(p))) return "partner_control";
  return null;
}
