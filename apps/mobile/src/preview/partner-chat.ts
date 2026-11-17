/**
 * Partner chat, as a front-end preview: sample messages, the "learning card" a member
 * shares right after a story, lesson, check-in or question, and a scripted partner who
 * reads, types and replies. Nothing leaves the phone; the real version needs a backend
 * with end-to-end delivery and read state.
 */
import type { Href } from "expo-router";
import type { IconName } from "@/components/icons";
import { storyById, trackOf } from "@/learn/stories";
import { colors } from "@/lib/theme";
import { PARTNER, partnerAnswers, questions, wisdom } from "./content";

export type ShareKind = "story" | "lesson" | "checkin" | "question" | "wisdom";

/** A card quoting what the member just learned, sent into the chat. */
export interface LearningCard {
  kind: ShareKind;
  kicker: string;
  title: string;
  quote: string;
  /** One extra line, such as "Try this week". */
  note?: string;
  color: string;
  icon: IconName;
  /** Openers tied to this card, shown as quick replies. */
  starters: string[];
  /** Where "Open" on the card goes. */
  href?: string;
}

export type Delivery = "sending" | "sent" | "delivered" | "read";

export interface ChatMessage {
  id: string;
  from: "me" | "partner";
  text?: string;
  card?: LearningCard;
  /** ISO time. */
  at: string;
  /** Only on my messages. */
  status?: Delivery;
  reactions?: { me?: string; partner?: string };
}

export const REACTIONS = ["♥", "😂", "🙏", "🤗", "💡"] as const;

export const defaultStarters = [
  "Thinking of you",
  "How's your day going?",
  "Can we talk tonight? Nothing bad 🙂",
  "Thank you for this morning",
];

/** The params a screen passes to open the chat with something to share. */
export interface ShareParams {
  share: ShareKind;
  id?: string;
  title?: string;
  quote?: string;
}

/** Builds the card for something the member just finished. */
export function cardFor(p: ShareParams): LearningCard | null {
  switch (p.share) {
    case "story": {
      const story = storyById(p.id ?? "");
      if (!story) return null;
      const track = trackOf(story.track);
      return {
        kind: "story",
        kicker: `Coach story · ${track.name}`,
        title: story.lesson.title,
        quote: `“${story.lesson.heard}” often means “${story.lesson.meant}”`,
        note: story.lesson.tryThis,
        color: track.color,
        icon: track.icon,
        href: `/story/${story.id}`,
        starters: [
          "Does this sound like us?",
          "Want to try this together this week?",
          `I think I do the “${story.lesson.heard}” thing sometimes.`,
        ],
      };
    }
    case "lesson":
      return {
        kind: "lesson",
        kicker: "From my lesson",
        title: p.title ?? "Something I learned",
        quote: trim(p.quote ?? "", 180),
        color: colors.sky,
        icon: "book",
        ...(p.id ? { href: `/lesson/${p.id}` } : {}),
        starters: [
          "This made me think of us.",
          "Can we talk about this on our walk?",
          "I'd like to get better at this.",
        ],
      };
    case "checkin":
      return {
        kind: "checkin",
        kicker: "My check-in today",
        title: `I'm feeling ${(p.title ?? "okay").toLowerCase()}`,
        quote: p.quote?.trim() || "No need to fix anything. I just wanted you to know.",
        color: colors.gold,
        icon: "sun",
        starters: [
          "A quiet evening would help.",
          "A hug later would be nice.",
          "Nothing to fix, just wanted you to know.",
        ],
      };
    case "question": {
      const i = Number(p.id ?? 0);
      return {
        kind: "question",
        kicker: "Tonight's question",
        title: p.title ?? questions[i] ?? "",
        quote: p.quote ?? "",
        ...(partnerAnswers[i] ? { note: `${PARTNER} said: ${partnerAnswers[i]}` } : {}),
        color: colors.rose,
        icon: "chat",
        href: "/us/question",
        starters: [
          "Your answer surprised me.",
          "Tell me more about yours?",
          "I loved what you said.",
        ],
      };
    }
    case "wisdom": {
      const w = wisdom.find((x) => x.id === p.id);
      if (!w) return null;
      return {
        kind: "wisdom",
        kicker: `Today's wisdom · ${w.tradition}`,
        title: `“${w.text}”`,
        quote: w.meaning,
        note: w.source,
        color: colors.gold,
        icon: "quote",
        href: "/today/wisdom",
        starters: [w.question, "This one's for both of us.", "Saving this for a hard day."],
      };
    }
  }
}

function trim(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

/** A short sample thread, so the screen opens on a real-feeling conversation. */
export function seedChat(): ChatMessage[] {
  const story = cardFor({ share: "story", id: "phone-at-dinner" });
  return [
    { id: "s1", from: "partner", text: "Home in 20. Chai?", at: hoursAgo(20.5) },
    { id: "s2", from: "me", text: "Already on ☕", at: hoursAgo(20.4), status: "read" },
    {
      id: "s3",
      from: "partner",
      at: hoursAgo(3.2),
      text: "Read this on the train. It's so us 😅",
      ...(story ? { card: story } : {}),
      reactions: { me: "😂" },
    },
    {
      id: "s4",
      from: "me",
      text: "Ha. Phones in the basket tonight?",
      at: hoursAgo(3.1),
      status: "read",
    },
    { id: "s5", from: "partner", text: "Deal. And I'm cooking 🍲", at: hoursAgo(2.9) },
  ];
}

const replies: Record<ShareKind, string[]> = {
  story: [
    "Okay this is a bit too accurate 😅 Let's try it tonight?",
    "I read it. I think I do this too. Talk at dinner?",
  ],
  lesson: [
    "Read it. Can we talk about it on our walk?",
    "Hmm, that's a good one. Thank you for sharing.",
  ],
  checkin: [
    "Thank you for telling me. I'll make dinner, you rest ♥",
    "I'm here. Want me to call at lunch?",
  ],
  question: ["I didn't know that about you. Tell me more tonight?", "Your answer made me smile."],
  wisdom: ["Saving this one.", "Needed this today, thank you."],
};

const small = [
  "Haha, same.",
  "That's sweet. Thank you ♥",
  "Tell me more tonight?",
  "Missing you a little today.",
];

/** The scripted partner's next reply to what I just sent. */
export function partnerReply(mine: ChatMessage, count: number): string {
  if (mine.card) {
    const options = replies[mine.card.kind];
    return options[count % options.length] ?? "♥";
  }
  const text = (mine.text ?? "").toLowerCase();
  if (/sorry|apolog/.test(text)) return "Thank you for saying that. I'm not upset any more ♥";
  if (/thank/.test(text)) return "Always 🙂";
  if (/talk|tonight/.test(text)) return "Yes, after dinner? Phones away.";
  if (text.endsWith("?")) return "Hmm, let me think… yes, I'd like that.";
  return small[count % small.length] ?? "♥";
}

/** Words that tend to land as blame. The nudge suggests an "I feel" start instead. */
const heated = /\b(always|never|whatever|your fault|you don'?t even|you'?re so|you only)\b/i;

export function soundsHeated(text: string): boolean {
  return heated.test(text);
}

export const chatHref = (p?: ShareParams): Href =>
  p
    ? {
        pathname: "/us/chat",
        params: Object.fromEntries(
          Object.entries(p).filter(([, v]) => v !== undefined && v !== ""),
        ) as Record<string, string>,
      }
    : "/us/chat";
