import { describe, expect, it } from "vitest";
import { shouldRegister } from "./OfflineReady";

const browser = { serviceWorker: {} };

describe("shouldRegister", () => {
  it("registers on the built site", () => {
    expect(shouldRegister({ NODE_ENV: "production" }, browser)).toBe(true);
  });

  it("stays off on a dev server unless asked for", () => {
    expect(shouldRegister({ NODE_ENV: "development" }, browser)).toBe(false);
    expect(shouldRegister({ NODE_ENV: "development", NEXT_PUBLIC_KP_SW: "1" }, browser)).toBe(true);
  });

  it("stays off where the browser has no service workers", () => {
    expect(shouldRegister({ NODE_ENV: "production" }, {})).toBe(false);
    expect(shouldRegister({ NODE_ENV: "production" }, undefined)).toBe(false);
  });
});
