// A transcript that failed is worked on again when it is sent again; one that worked is not.
import { beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { memorySupabase } from "@/test/memory-supabase";

type Row = Record<string, unknown>;
const t = vi.hoisted(() => ({ rows: {} as Record<string, Row[]>, fetch: vi.fn() }));
vi.mock("@/lib/observability/webhook", () => ({
  withWebhookInstrumentation: (_: string, handler: unknown) => handler,
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () =>
    memorySupabase(t.rows, { unique: { webhook_events: ["source", "external_event_id"] } } as never)
      .client,
}));
vi.mock("@/lib/integrations/fireflies/client", async (real) => ({
  ...(await real<object>()),
  fetchFirefliesTranscript: t.fetch,
}));

import { POST } from "./route";

const send = async () => {
  const res = await POST(
    new Request("https://x.test/api/webhooks/fireflies-transcript?token=k", {
      method: "POST",
      body: JSON.stringify({ meetingId: "m-1" }),
    })
  );
  return { status: res.status, body: await res.json() };
};
const event = () => t.rows.webhook_events[0];

beforeEach(() => {
  vi.stubEnv("FIREFLIES_WEBHOOK_TOKEN", "k");
  vi.spyOn(console, "error").mockImplementation(() => {});
  t.rows = { webhook_events: [], bookings: [], notifications: [] };
  t.fetch.mockReset().mockRejectedValue(new Error("Fireflies HTTP 503"));
});

it("asks for it again after a failure, and works on it when it comes", async () => {
  expect((await send()).status).toBe(500);
  expect(event()).toMatchObject({
    processed: false,
    attempts: 1,
    error_message: expect.any(String),
  });
  // the second time it is read, and there is no booking behind it: settled
  t.fetch.mockResolvedValue({ sentences: [], duration: 60, date: Date.now(), meeting_link: null });
  expect(await send()).toEqual({ status: 200, body: { received: true, note: "no_booking_match" } });
  expect(event()).toMatchObject({ processed: true, attempts: 2 });
  expect(t.rows.webhook_events).toHaveLength(1);
});

it("does not work twice on one that went through", async () => {
  t.rows.webhook_events.push({
    id: "e",
    source: "fireflies",
    external_event_id: "m-1",
    processed: true,
    attempts: 1,
    error_message: null,
  });
  expect((await send()).body).toEqual({ received: true, duplicate: true });
  expect(t.fetch).not.toHaveBeenCalled();
});

it("leaves it for the admin after five tries", async () => {
  for (let i = 1; i < 5; i++) expect((await send()).status).toBe(500);
  expect(await send()).toEqual({ status: 200, body: { received: true, note: "gave_up" } });
  expect(event()).toMatchObject({ processed: false, gave_up_at: expect.any(String) });
  expect((await send()).body).toEqual({ received: true, duplicate: true });
  expect(t.fetch).toHaveBeenCalledTimes(5);
});
