// A person's words reach Slack as words: none of Slack's own marks inside them take effect.
import { beforeEach, expect, it, vi } from "vitest";

const post = vi.hoisted(() => vi.fn(async (_message: { text: string }) => sent));
const sent = vi.hoisted(() => ({ ok: true, ts: "1.1", channel: "C1" }));
vi.mock("@slack/web-api", () => ({
  WebClient: class {
    chat = { postMessage: post };
  },
}));

import { postMessage } from "./adapter";

beforeEach(() => vi.stubEnv("SLACK_BOT_TOKEN", "test-token-not-real"));

it("writes out the marks in a name and a message, and leaves the photo links working", async () => {
  await postMessage({
    channelId: "C1",
    displayName: "Maya <K>",
    content: "is 3 < 5 & 5 > 3? <!everyone>",
    imageUrls: ["https://example.test/photo?a=1&b=2"],
  });
  expect(post.mock.calls[0][0].text).toBe(
    "*Maya &lt;K&gt;:* is 3 &lt; 5 &amp; 5 &gt; 3? &lt;!everyone&gt;\nhttps://example.test/photo?a=1&b=2"
  );
});
