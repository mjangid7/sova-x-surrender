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
  /** e.g. "Leads on money; shares household; emotional needs: space first". */
  expectations: string | null;
  memory: MemoryRow[];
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
  if (conversationSummary) lines.push(`\n## Earlier in this conversation\n${conversationSummary}`);
  return lines.join("\n");
}
