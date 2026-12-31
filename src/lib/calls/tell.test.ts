import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ send: vi.fn(), post: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/resend/client", () => ({
  resend: { emails: { send: m.send } },
  FROM: "k",
}));
vi.mock("@/lib/mail/post", () => ({ postNow: m.post }));
vi.mock("@/lib/reserve/notify", () => ({ appUrl: () => "https://karmanprep.com" }));

import { tellCall } from "./tell";

const call = {
  id: "c1",
  at: Date.parse("2027-03-05T19:00:00-06:00"),
  name: "Dana, Lee",
  email: "dana@example.com",
  phone: "+15125550142",
  zone: "America/New_York",
  plan: "Private 20",
  changed: 1_800_000_000,
};
const invite = () =>
  Buffer.from(m.send.mock.lastCall![0].attachments[0].content, "base64").toString();

beforeEach(() => {
  vi.clearAllMocks();
  m.send.mockResolvedValue({ error: null });
  vi.stubEnv("ADMIN_NOTIFICATION_EMAIL", "admin@example.com");
  vi.stubEnv("RESEND_API_KEY", "re_test");
});

it("tells the founder in Central with an invite, and the family in their own zone with their link", async () => {
  await tellCall(call, "booked", "KEY");
  const sent = m.send.mock.calls[0][0];
  expect(sent.text).toContain(
    "Friday, March 5, 7 pm Central Time\nFor them: Friday, March 5, 8 pm Eastern Time"
  );
  expect(invite()).toContain("DTSTART:20270306T010000Z\r\nDTEND:20270306T012000Z");
  const mail = m.post.mock.calls[0][0];
  expect(mail).toMatchObject({ id: "parent/call-booked", to: "dana@example.com" });
  expect(JSON.stringify(mail.mail)).toContain("8\u00a0pm");
  expect(JSON.stringify(mail.mail)).not.toMatch(/Eastern|Central/);
  expect(JSON.stringify(mail.mail)).toContain("https://karmanprep.com/call?c=KEY");
});

it("takes a canceled call off his calendar, under the same name", async () => {
  await tellCall(call, "canceled", "KEY");
  expect(invite()).toMatch(/METHOD:CANCEL[\s\S]*UID:call-c1@[\s\S]*STATUS:CANCELLED/);
  expect(m.post).not.toHaveBeenCalled();
});
