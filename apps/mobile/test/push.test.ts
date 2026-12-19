import { describe, expect, it, vi } from "vitest";

vi.mock("expo-device", () => ({ isDevice: true }));
vi.mock("expo-notifications", () => ({}));
vi.mock("expo-constants", () => ({ default: {} }));
vi.mock("react-native", () => ({ Platform: { OS: "android" } }));
vi.mock("../src/lib/storage", () => ({ storage: {} }));

const { notificationPath } = await import("../src/lib/push");

describe("where a tapped notification goes", () => {
  it("opens paths inside the app", () => {
    expect(notificationPath({ url: "/us/topic/7f0c2c1e-1b2a-4c3d-8e9f-0a1b2c3d4e5f" })).toBe(
      "/us/topic/7f0c2c1e-1b2a-4c3d-8e9f-0a1b2c3d4e5f",
    );
    expect(notificationPath({ url: "/checkin" })).toBe("/checkin");
  });

  it("never opens a web page or anything odd", () => {
    expect(notificationPath({ url: "https://example.com" })).toBeNull();
    expect(notificationPath({ url: "//example.com/x" })).toBeNull();
    expect(notificationPath({ url: "/us?next=https://x" })).toBeNull();
    expect(notificationPath({})).toBeNull();
    expect(notificationPath(null)).toBeNull();
  });
});
