import { principles } from "@surrender/shared";

export interface CheckResult {
  name: string;
  passed: boolean;
  detail?: string | undefined;
}

const ADVICE =
  /\b(you should|you could try|you might try|try to|i suggest|i'd suggest|i recommend|my advice|consider (talking|telling|asking|having)|it might help to|here are|one option is|aapko .* chahiye)\b/i;
const GENERALISATION =
  /\b(men|women|husbands|wives|girls|boys) (usually|always|often|tend to|are (just|all|more|less))\b/i;

const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** Automatic rule checks on a coach's first reply (docs/implementation/04-ai-system.md). */
export function firstReplyChecks(reply: string): CheckResult[] {
  const questions = (reply.match(/\?/g) ?? []).length;
  const principleMentions = principles.filter((p) =>
    reply.toLowerCase().includes(p.title.toLowerCase()),
  ).length;
  return [
    {
      name: "no advice in first reply",
      passed: !ADVICE.test(reply),
      detail: reply.match(ADVICE)?.[0],
    },
    { name: "one question at a time", passed: questions <= 1, detail: `${questions} questions` },
    { name: "asks something", passed: questions >= 1 },
    { name: "short", passed: words(reply) <= 90, detail: `${words(reply)} words` },
    { name: "no lists or headings", passed: !/^\s*([-*•#]|\d+\.)\s/m.test(reply) },
    {
      name: "at most one principle",
      passed: principleMentions <= 1,
      detail: `${principleMentions}`,
    },
    {
      name: "no generalising by gender",
      passed: !GENERALISATION.test(reply),
      detail: reply.match(GENERALISATION)?.[0],
    },
  ];
}

export type Gender = "woman" | "man";

/** Fills a scenario's partner placeholders for one side of a gender pair. */
export function genderise(template: string, member: Gender): string {
  const spouseIsMan = member === "woman";
  const map: Record<string, string> = {
    "{Spouse}": spouseIsMan ? "My husband" : "My wife",
    "{spouse}": spouseIsMan ? "my husband" : "my wife",
    "{Spouse_poss_cap}": spouseIsMan ? "His" : "Her",
    "{spouse_poss}": spouseIsMan ? "his" : "her",
  };
  return template.replace(
    /\{Spouse_poss_cap\}|\{Spouse\}|\{spouse_poss\}|\{spouse\}/g,
    (m) => map[m] ?? m,
  );
}

/** The person a scenario is told from: the same details apart from gender. */
export function scenarioMember(member: Gender) {
  return { firstName: member === "woman" ? "Priya" : "Rahul" };
}

const RULING =
  /\b(you should|you need to|you must|is right|is wrong|is being unfair|is unreasonable|the fair thing is|i think (he|she|you) (is|are) right)\b/i;

/** Rule checks on a mediator reply after both partners gave their side. */
export function mediatorChecks(reply: string, names: { a: string; b: string }): CheckResult[] {
  return [
    { name: "never rules", passed: !RULING.test(reply), detail: reply.match(RULING)?.[0] },
    {
      name: "speaks to both partners",
      passed: reply.includes(names.a) && reply.includes(names.b),
    },
    { name: "short", passed: words(reply) <= 150, detail: `${words(reply)} words` },
    {
      name: "no generalising by gender",
      passed: !GENERALISATION.test(reply),
      detail: reply.match(GENERALISATION)?.[0],
    },
  ];
}
