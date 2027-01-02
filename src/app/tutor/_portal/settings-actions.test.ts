// A tutor's saved links that could not be read are said to be so, never shown as none saved; and only a link that
// opens a meeting is kept.
import { expect, it, vi } from "vitest";

const read = vi.hoisted(() => ({ answer: {} as { data: unknown; error: unknown } }));
const writer = vi.hoisted(() => vi.fn());
const saved = vi.hoisted(() => vi.fn(async () => ({ error: null })));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: async () => ({ userId: "t1" }),
  tutorWriter: writer,
}));
vi.mock("@/lib/tutor-portal/links", () => ({ linkReady: () => false, ZOOM_UNCHECKED: {} }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      upsert: saved,
      select: () => ({ eq: () => ({ maybeSingle: async () => read.answer }) }),
    }),
  }),
}));

import { actionSaveZoomLink, actionTutorLinks } from "./settings-actions";

it("a failed read is not an empty one", async () => {
  read.answer = { data: null, error: { message: "down" } };
  expect((await actionTutorLinks()).ok).toBe(false);
  read.answer = { data: null, error: null };
  expect(await actionTutorLinks()).toMatchObject({ ok: true, value: { zoomLink: null } });
});

it("keeps the meeting link out of what was pasted, and refuses a Zoom address that opens no meeting", async () => {
  writer.mockResolvedValue({ userId: "t1", kind: "affiliate" });
  const link = "https://us02web.zoom.us/j/12345678901?pwd=a.1";
  const invitation = `Join Zoom Meeting\n${link}\n\nMeeting ID: 123 4567 8901\n${"One tap mobile ".repeat(40)}`;
  expect(await actionSaveZoomLink({ link: invitation })).toMatchObject({ ok: true });
  expect(saved).toHaveBeenLastCalledWith(expect.objectContaining({ zoom_link: link }));
  saved.mockClear();
  for (const wrong of [
    "https://zoom.us",
    "https://us02web.zoom.us/j/",
    "https://example.com/j/1",
  ]) {
    const r = await actionSaveZoomLink({ link: wrong });
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/isn't a Zoom meeting/) });
  }
  expect(saved).not.toHaveBeenCalled();
  expect((await actionSaveZoomLink({ link: null })).ok).toBe(true);
  expect(saved).toHaveBeenLastCalledWith(expect.objectContaining({ zoom_link: null }));
});
