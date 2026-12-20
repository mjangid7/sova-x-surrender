import type { Locale } from "@surrender/shared";

export const stages = [
  "getting_ready",
  "getting_to_know",
  "getting_serious",
  "starting_again",
  "couple",
] as const;
export type Stage = (typeof stages)[number];

export const memoryKinds = ["goal", "commitment", "fact"] as const;
export type MemoryKind = (typeof memoryKinds)[number];

export interface MemoryRow {
  kind: MemoryKind;
  content: string;
}

/** What the coach knows about one member. First name only, never a phone number. */
export interface MemberContext {
  firstName: string;
  stage: Stage;
  locale: Locale;
  /**
   * From the profile: "woman", "man", or null when not given. Used only to choose which
   * helplines a safety response names, never in the coach's advice.
   */
  gender?: "woman" | "man" | null;
  /** e.g. "Leads on money; shares household; emotional needs: space first". */
  expectations: string | null;
  memory: MemoryRow[];
  /** The last few daily check-ins, newest first, so the coach remembers them. */
  recentCheckins?: { day: string; mood: number; note: string | null }[];
}

/** The member block, which sits below the cache boundary. */
export function memberBlock(member: MemberContext, conversationSummary: string | null): string {
  const lines = [
    "## This member",
    `First name: ${member.firstName}`,
    `Stage: ${member.stage}`,
    `Usual language: ${member.locale === "hi" ? "Hinglish" : "English"}`,
  ];
  if (member.expectations) lines.push(`Their expectations profile: ${member.expectations}`);
  for (const kind of ["goal", "commitment", "fact"] as const) {
    const rows = member.memory.filter((m) => m.kind === kind);
    if (rows.length)
      lines.push(
        `${kind[0]?.toUpperCase()}${kind.slice(1)}s:\n${rows.map((r) => `- ${r.content}`).join("\n")}`,
      );
  }
  if (member.recentCheckins?.length)
    lines.push(
      `Recent check-ins (mood 1 very low to 5 very good):\n${member.recentCheckins
        .map((c) => `- ${c.day}: mood ${c.mood}${c.note ? `, on their mind: ${c.note}` : ""}`)
        .join("\n")}`,
    );
  if (conversationSummary) lines.push(`\n## Earlier in this conversation\n${conversationSummary}`);
  return lines.join("\n");
}
