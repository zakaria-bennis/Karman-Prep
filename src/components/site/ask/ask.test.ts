// @vitest-environment jsdom
// What a visitor is told when a question gets no answer.
import { afterEach, expect, it, vi } from "vitest";
import { askKarman, type AskWords } from "./ask";

const words = { broke: "Broke.", busy: "Busy:", offline: "You're offline." } as AskWords;
const ask = () => askKarman("How much is it?", [], words, "hello@example.com");
afterEach(() => vi.restoreAllMocks());

it("says the connection is gone, and does not blame the assistant", async () => {
  vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  expect(await ask()).toBe("You're offline.");
});

it("points to a person when the assistant itself failed", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 500 }));
  expect(await ask()).toBe("Broke. hello@example.com");
});
