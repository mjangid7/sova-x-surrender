import { describe, expect, it } from "vitest";
import { createHealthHandler } from "../src/health";

describe("health handler", () => {
  it("answers ok with config and database checks, no member data", async () => {
    const handler = createHealthHandler({ environment: "staging", ping: async () => 1 });
    const response = await handler(new Request("https://x/functions/v1/health"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "ok",
      environment: "staging",
      checks: { config: "ok", database: "ok" },
    });
  });

  it("answers 503 without error detail when the database does not answer", async () => {
    const events: string[] = [];
    const handler = createHealthHandler({
      environment: "production",
      ping: async () => {
        throw new Error("connect postgres://coach_service:secret@db.internal failed");
      },
      log: (event) => events.push(event),
    });
    const response = await handler(new Request("https://x/functions/v1/health"));
    expect(response.status).toBe(503);
    const body = await response.text();
    expect(body).toContain("unavailable");
    expect(body).not.toContain("secret");
    expect(body).not.toContain("db.internal");
    expect(events).toEqual(["health_unavailable"]);
  });

  it("skips the database check when no ping is supplied and refuses writes", async () => {
    const handler = createHealthHandler({ environment: "local" });
    const ok = await handler(new Request("https://x/functions/v1/health"));
    expect((await ok.json()).checks.database).toBe("skipped");
    const post = await handler(new Request("https://x/functions/v1/health", { method: "POST" }));
    expect(post.status).toBe(405);
  });
});
