import { describe, expect, it } from "vitest";
import { dayOffset } from "../src/lib/dates";
import {
  cadenceStatus,
  dueText,
  evidenceInfo,
  nextDue,
  rules,
  tipFor,
  weekStart,
  type CadenceLog,
} from "../src/lib/rules";

const NOW = "2026-11-18"; // a Wednesday

describe("relationship rules", () => {
  it("labels every rule with known evidence and unique ids", () => {
    expect(new Set(rules.map((r) => r.id)).size).toBe(rules.length);
    for (const r of rules) {
      expect(evidenceInfo[r.evidence]).toBeDefined();
      expect(r.how.length).toBeGreaterThan(0);
      expect(r.source.length).toBeGreaterThan(0);
    }
  });

  it("is honest that 2-2-2-2 isn't proven and love languages lack support", () => {
    const rule = rules.find((r) => r.id === "two-two-two-two");
    expect(rule?.evidence).toBe("practice");
    expect(rule?.why).toMatch(/isn't scientifically proven/);
    expect(rules.find((r) => r.id === "love-languages")?.evidence).toBe("unproven");
  });
});

describe("2-2-2-2 rhythm", () => {
  it("starts weeks on Monday", () => {
    expect(weekStart(NOW)).toBe("2026-11-16");
    expect(weekStart("2026-11-16")).toBe("2026-11-16");
    expect(weekStart("2026-11-22")).toBe("2026-11-16");
  });

  it("adds up this week's minutes only", () => {
    const log: CadenceLog[] = [
      { id: "a", kind: "hours", day: "2026-11-16", minutes: 60 },
      { id: "b", kind: "hours", day: "2026-11-15", minutes: 90 },
      { id: "c", kind: "hours", day: NOW, minutes: 30 },
    ];
    const s = cadenceStatus("hours", log, NOW);
    expect(s.minutesThisWeek).toBe(90);
    expect(s.progress).toBeCloseTo(0.75);
    expect(s.done).toBe(false);
    expect(dueText(s)).toBe("30m to go · 4 days left");
  });

  it("works out when a date is due and when it's overdue", () => {
    const recent = cadenceStatus("date", [{ id: "d", kind: "date", day: dayOffset(-4, NOW) }], NOW);
    expect(recent.daysLeft).toBe(10);
    expect(dueText(recent)).toBe("Next in 10 days");
    const late = cadenceStatus("date", [{ id: "d", kind: "date", day: dayOffset(-20, NOW) }], NOW);
    expect(late.daysLeft).toBe(-6);
    expect(dueText(late)).toBe("Overdue by 6 days");
    expect(nextDue([{ id: "d", kind: "date", day: dayOffset(-20, NOW) }], NOW).id).toBe("date");
  });

  it("counts logged minutes this week from an empty log up", () => {
    expect(cadenceStatus("hours", [], NOW).minutesThisWeek).toBe(0);
    const log: CadenceLog[] = [{ id: "h", kind: "hours", day: NOW, minutes: 75 }];
    expect(cadenceStatus("hours", log, NOW).minutesThisWeek).toBe(75);
  });
});

describe("contextual tips", () => {
  it("prefers conflict, then a stressed partner, then an overdue date", () => {
    const pool = (ctx: string) =>
      rules.filter((r) => r.contexts.includes(ctx as never)).map((r) => r.id);
    expect(pool("conflict")).toContain(tipFor({ conflict: true, day: NOW }).rule.id);
    expect(pool("partner-stressed")).toContain(tipFor({ partnerStressed: true, day: NOW }).rule.id);
    const overdue = tipFor({
      day: NOW,
      rhythm: [{ id: "d", kind: "date", day: dayOffset(-20, NOW) }],
    });
    expect(overdue.reason).toBe("Your date is overdue");
    expect(tipFor({ day: NOW, hour: 8, rhythm: [] }).reason).toBe("A date is due soon");
    expect(tipFor({ day: NOW, hour: 8 }).reason).toBe("For this morning");
  });
});
