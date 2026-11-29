import { describe, expect, it } from "vitest";
import { safeBreadcrumb, safeEvent, safeProps, safeUrl } from "../src/lib/telemetry/privacy";

describe("analytics properties", () => {
  it("keeps numbers, booleans and short tokens", () => {
    expect(safeProps({ screen: "coach/chat", count: 3, partner: true, plan: "couple" })).toEqual({
      screen: "coach/chat",
      count: 3,
      partner: true,
      plan: "couple",
    });
  });

  it("drops free text, so a member's words can't be sent", () => {
    expect(
      safeProps({ note: "he never listens to me", long: "x".repeat(60), ok: "lesson-12" }),
    ).toEqual({ ok: "lesson-12" });
    expect(safeProps({ "bad key": 1, n: Number.NaN })).toEqual({});
  });
});

describe("crash reports", () => {
  it("strips queries, ids and phone numbers from URLs", () => {
    expect(
      safeUrl(
        "https://x.supabase.co/functions/v1/us/topics/3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90?q=secret",
      ),
    ).toBe("https://x.supabase.co/functions/v1/us/topics/:id");
    expect(safeUrl("/login/+91 98765 43210")).toBe("/login/:phone");
  });

  it("drops console and touch breadcrumbs and keeps only safe request fields", () => {
    expect(safeBreadcrumb({ category: "console", message: "draft: I feel" })).toBeNull();
    expect(safeBreadcrumb({ category: "touch", message: "Send" })).toBeNull();
    expect(
      safeBreadcrumb({
        category: "fetch",
        message: "POST body",
        data: { url: "https://a/b?x=1", method: "POST", status_code: 200, body: "hi" },
      }),
    ).toEqual({
      category: "fetch",
      data: { url: "https://a/b", method: "POST", status_code: 200 },
    });
  });

  it("keeps the error type and member id, and removes messages and request data", () => {
    const event = safeEvent({
      message: "failed for 'my husband said'",
      user: { id: "m1", phone_number: "+919876543210" } as { id: string },
      request: { data: "secret" },
      extra: { draft: "secret" },
      exception: { values: [{ type: "TypeError", value: "cannot read 'my husband said'" }] },
      breadcrumbs: [{ category: "console", message: "secret" }, { category: "navigation" }],
    });
    expect(event).toEqual({
      user: { id: "m1" },
      exception: { values: [{ type: "TypeError", value: "TypeError" }] },
      breadcrumbs: [{ category: "navigation", data: {} }],
    });
    expect(JSON.stringify(event)).not.toContain("secret");
    expect(JSON.stringify(event)).not.toContain("husband");
  });
});
