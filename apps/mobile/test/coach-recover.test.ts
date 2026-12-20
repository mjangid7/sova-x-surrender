import { describe, expect, it } from "vitest";
import { recoverExchange, savedExchange } from "../src/lib/coach-recover";
import type { ChatLine, ThreadData } from "../src/lib/api/types";

const line = (id: string, role: ChatLine["role"], text: string): ChatLine => ({ id, role, text });
const thread = (messages: ChatLine[]): ThreadData => ({ id: "t1", stopped: false, messages });

describe("a coach message whose connection dropped", () => {
  const before = [line("1", "member", "hi"), line("2", "coach", "Hello.")];

  it("is shown as saved when the server saved it", () => {
    const after = thread([
      ...before,
      line("3", "member", "I'm tired"),
      line("4", "coach", "Tell me more."),
    ]);
    expect(savedExchange(after, "I'm tired", 2)).toHaveLength(4);
  });

  it("goes back in the box when it was not saved", () => {
    expect(savedExchange(thread(before), "I'm tired", 2)).toBeNull();
    // The same words sent earlier don't count: the thread must have grown.
    const earlier = thread([line("1", "member", "I'm tired"), line("2", "coach", "Okay.")]);
    expect(savedExchange(earlier, "I'm tired", 2)).toBeNull();
  });

  it("finds a first message in the thread it started, only if that thread is new", async () => {
    const now = Date.parse("2026-12-20T08:00:00Z");
    const api = (lastMessageAt: string) => ({
      getThreads: async () => [{ id: "t9", lastMessageAt, stopped: false }],
      getThread: async () =>
        thread([line("1", "member", "hello"), line("2", "coach", "Hi, what's on your mind?")]),
    });
    expect(
      await recoverExchange(api("2026-12-20T08:00:05Z"), {
        threadId: null,
        message: "hello",
        linesBefore: 0,
        sentAt: now,
      }),
    ).toMatchObject({ threadId: "t9" });
    expect(
      await recoverExchange(api("2026-12-19T08:00:00Z"), {
        threadId: null,
        message: "hello",
        linesBefore: 0,
        sentAt: now,
      }),
    ).toBeNull();
  });
});
