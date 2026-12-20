import type { Locale } from "@sova/shared";
import { z } from "zod";
import type { LanguageModel, StopReason } from "./llm";
import { detectCrisis } from "./crisis";
import { MODELS } from "./models";
import { MEDIATOR_INSTRUCTIONS, STEP_TASKS } from "./prompts/mediator";
import { PRINCIPLES_BLOCK } from "./prompts/coach";

export type MediationStep = 1 | 2 | 3 | 4 | 5;

export interface SharedLine {
  /** "a" opened the topic, "b" is the other partner. */
  author: "a" | "b" | "mediator";
  text: string;
}

export interface MediationInput {
  step: MediationStep;
  title: string;
  /** The language of the partner who opened the topic. */
  locale: Locale;
  /** The other partner's language, when it differs from the opener's. */
  partnerLocale?: Locale;
  names: { a: string; b: string };
  /** The topic's messages so far, oldest first, including the newest one. */
  messages: SharedLine[];
  /** e.g. "Money: Asha wants to lead, Ravi wants to share". Only when both agreed to compare. */
  comparison: string | null;
  /** Titles and text of the couple's active agreements. */
  agreements: string[];
}

const RECENT = 30;

function transcript(input: MediationInput): string {
  return input.messages
    .slice(-RECENT)
    .map(
      (m) =>
        `${m.author === "mediator" ? "Mediator" : m.author === "a" ? input.names.a : input.names.b}: ${m.text}`,
    )
    .join("\n\n");
}

const LANGUAGE_NAME = { en: "English", hi: "Hinglish" } as const;
const languageName = (l: Locale) => LANGUAGE_NAME[l === "hi" ? "hi" : "en"];

/** Which language to answer in. Partners who write in different languages each get their own. */
function languageLine(input: MediationInput): string {
  const a = languageName(input.locale);
  const b = languageName(input.partnerLocale ?? input.locale);
  if (a === b) return `Usual language: ${a}`;
  return `Languages: ${input.names.a} usually writes in ${a} and ${input.names.b} in ${b}. They read the same reply, so speak to each of them in their own language: what you say to or about ${input.names.a} in ${a}, and to or about ${input.names.b} in ${b}. Anything meant for both, say briefly in both. If either of them writes in the other language, follow what they actually write.`;
}

function context(input: MediationInput): string {
  return [
    "## This couple",
    `Partners: ${input.names.a} (opened this topic) and ${input.names.b}`,
    languageLine(input),
    input.comparison ? `Expectations they both chose to compare: ${input.comparison}` : null,
    input.agreements.length
      ? `Their current agreements:\n${input.agreements.map((a) => `- ${a}`).join("\n")}`
      : null,
    `\n## This topic\n${input.title}\nCurrent step: ${input.step} of 5`,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Streams the mediator's turn for steps 1 to 4. Step 5 is a structured draft agreement,
 * from `draftAgreement`. The safety check runs before this, on every partner message.
 */
export async function mediatorReply(
  model: LanguageModel,
  input: MediationInput,
  onText: (delta: string) => void = () => undefined,
): Promise<{ text: string; stopReason: StopReason }> {
  // Crisis pre-check (FR-AI-2): a plainly stated crisis in the newest partner
  // message pauses mediation with a fixed line; the model is not called. The
  // server's safety flow normally catches this before saving, this is the floor.
  const newest = [...input.messages].reverse().find((m) => m.author !== "mediator");
  if (newest && detectCrisis(newest.text)) {
    const text = mediatorFixedForBoth("pause", [input.locale, input.partnerLocale ?? input.locale]);
    onText(text);
    return { text, stopReason: "end_turn" as const };
  }
  const step = Math.min(input.step, 4) as 1 | 2 | 3 | 4;
  const task = STEP_TASKS[step].replace(/\{A\}/g, input.names.a).replace(/\{B\}/g, input.names.b);
  return model.streamText(
    {
      job: "mediator",
      model: MODELS.conversation,
      system: [
        { text: MEDIATOR_INSTRUCTIONS },
        { text: PRINCIPLES_BLOCK, cache: true },
        { text: context(input) },
      ],
      messages: [{ role: "user", content: `${transcript(input)}\n\n---\nYour turn now. ${task}` }],
      maxTokens: 6000,
      effort: "low",
    },
    onText,
  );
}

export const agreementDraft = z.object({
  /** False when the couple has not yet settled on one option. */
  agreed: z.boolean(),
  title: z.string().min(1).max(80),
  /** Who does what, in the couple's own words. */
  body: z.string().min(1).max(600),
  /** Days until the couple checks whether it is working. */
  reviewInDays: z.number().int().min(7).max(90),
});
export type AgreementDraft = z.infer<typeof agreementDraft>;

/** Turns the option the couple chose into a structured agreement (04-ai-system.md). */
export async function draftAgreement(
  model: LanguageModel,
  input: MediationInput,
): Promise<AgreementDraft | null> {
  const newest = [...input.messages].reverse().find((m) => m.author !== "mediator");
  if (newest && detectCrisis(newest.text)) return null;
  const { value } = await model.generateJson({
    job: "agreement",
    model: MODELS.conversation,
    system: [
      { text: MEDIATOR_INSTRUCTIONS },
      { text: PRINCIPLES_BLOCK, cache: true },
      { text: context(input) },
    ],
    messages: [
      {
        role: "user",
        content: `${transcript(input)}\n\n---\nIf both partners have clearly chosen or adjusted one option, set agreed to true and write the agreement they reached, as a draft for both to accept. If they have not both settled on one option, set agreed to false and fill the other fields briefly. Title: a few words. Body: who does what and when, in their own words, naming each partner, at most three sentences, in the language they used. reviewInDays: when they should check it is working, usually 14 to 30. Do not add anything they did not agree to.`,
      },
    ],
    maxTokens: 4000,
    effort: "low",
    schema: agreementDraft,
  });
  return value?.agreed ? value : null;
}

/** Fixed lines for the shared space, written by people, never improvised. */
const fixed = {
  en: {
    pause: "Let's pause this conversation here for now. You can come back to it later.",
    rephrase:
      "Let's keep this space safe for both of you. {name}, could you say that again as what you need, rather than about {other}?",
    holding: "I need a moment before I can reply. Please try again shortly.",
    draft:
      "Here is a draft agreement based on what you chose. Each of you can accept it, or say what to change.",
  },
  hi: {
    pause: "Chaliye, abhi yeh baatcheet yahin rokte hain. Aap baad mein iss par wapas aa sakte ho.",
    rephrase:
      "Iss jagah ko dono ke liye safe rakhte hain. {name}, kya aap yeh dobara is tarah keh sakte ho ki aapko kya chahiye, {other} ke baare mein kehne ke bajaye?",
    holding: "Mujhe jawab dene se pehle thoda waqt chahiye. Thodi der mein phir try karo.",
    draft:
      "Aapne jo chuna, uske hisaab se yeh ek draft agreement hai. Aap dono ise accept kar sakte ho, ya bata sakte ho kya badalna hai.",
  },
};

export type MediatorFixed = keyof (typeof fixed)["en"];

export function mediatorFixed(
  kind: MediatorFixed,
  locale: Locale,
  names: { name?: string; other?: string } = {},
): string {
  return fixed[locale === "hi" ? "hi" : "en"][kind]
    .replace("{name}", names.name ?? "")
    .replace("{other}", names.other ?? "");
}

/**
 * A fixed line both partners read: once in each of their languages when they differ, so
 * neither is left reading the other's language.
 */
export function mediatorFixedForBoth(
  kind: MediatorFixed,
  locales: Locale[],
  names: { name?: string; other?: string } = {},
): string {
  const distinct = [...new Set(locales.map((l) => (l === "hi" ? "hi" : "en")))];
  return distinct.map((l) => mediatorFixed(kind, l, names)).join("\n\n");
}
