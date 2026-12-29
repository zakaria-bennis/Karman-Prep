import { describe, expect, it } from "vitest";
import { appleHealth, calendarHealth, toFix, zoomHealth, type ZoomKept } from "./health";

const facts = (type: number, recording: object) => ({
  user: { type },
  settings: { recording },
  recentTranscript: null,
});
const ALL_ON = { cloud_recording: true, recording_audio_transcript: true, auto_recording: "cloud" };
const kept: ZoomKept = {
  zoom_connected_at: "2026-12-01T00:00:00Z",
  zoom_account_email: "priya@example.com",
  zoom_check: facts(2, ALL_ON),
  zoom_checked_at: "2026-12-29T00:00:00Z",
  zoom_unsure_at: null,
  zoom_lost_at: null,
};

describe("Zoom", () => {
  it("is fine with a paid plan and every setting on", () => {
    expect(zoomHealth(kept)).toMatchObject({
      health: "ok",
      account: "priya@example.com",
      plan: "paid",
      fix: null,
    });
    expect(zoomHealth(kept).settings.map((x) => x.on)).toEqual([true, true, true, true]);
  });

  it("names the one thing to mend, the plan before the settings it opens", () => {
    const with_ = (check: ZoomKept["zoom_check"]) => zoomHealth({ ...kept, zoom_check: check });
    const off = {
      cloud_recording: false,
      recording_audio_transcript: false,
      auto_recording: "none",
    };
    expect(with_(facts(1, off)).fix?.label).toBe("See Zoom plans");
    expect(with_(facts(2, off)).fix?.says).toMatch(/^Cloud Recording is off/);
    expect(with_(facts(2, { ...ALL_ON, recording_audio_transcript: false })).fix?.says).toMatch(
      /^Audio transcript is off/
    );
    expect(with_(facts(2, { ...ALL_ON, auto_recording: "local" })).health).toBe("fix");
  });

  it("no answer is 'unsure', never broken, and keeps what was known", () => {
    const now = zoomHealth({ ...kept, zoom_unsure_at: "2026-12-29T06:00:00Z" });
    expect(now).toMatchObject({ health: "unsure", fix: null, account: "priya@example.com" });
    // connected a moment ago, not looked at yet
    const fresh = zoomHealth({ ...kept, zoom_check: null, zoom_checked_at: null });
    expect(fresh).toMatchObject({ health: "unsure", fix: null });
    // a setting Zoom's answer left out is not known, not off
    expect(zoomHealth({ ...kept, zoom_check: facts(2, {}) })).toMatchObject({ health: "ok" });
  });

  it("refused by Zoom: which account it was, and one button to connect again", () => {
    const lost = zoomHealth({
      ...kept,
      zoom_connected_at: null,
      zoom_lost_at: "2026-12-29T01:00:00Z",
    });
    expect(lost).toMatchObject({ health: "fix", account: "priya@example.com" });
    expect(lost.fix).toMatchObject({ label: "Connect again", href: "/api/tutor/link/zoom/start" });
    expect(zoomHealth(null).health).toBe("off");
    expect(zoomHealth({ ...kept, zoom_connected_at: null }).health).toBe("off");
  });
});

describe("calendars", () => {
  const linked = { provider: "google", account: "priya@example.com", state: "on" } as const;
  it("says which one, whether it answers, and what to do when it is refused", () => {
    expect(calendarHealth("google", linked).health).toBe("ok");
    expect(calendarHealth("microsoft", linked).health).toBe("off");
    expect(calendarHealth("google", { ...linked, unsure: true })).toMatchObject({
      health: "unsure",
      fix: null,
    });
    expect(calendarHealth("google", { ...linked, state: "refused" }).fix?.href).toBe(
      "/api/tutor/calendar/google/start"
    );
  });
  it("Apple: on, but read by no calendar yet, is waiting", () => {
    expect(appleHealth(null).health).toBe("off");
    expect(appleHealth({ fetchedAt: null, by: null }).health).toBe("waiting");
    expect(appleHealth({ fetchedAt: "2026-12-29T00:00:00Z", by: "apple" }).health).toBe("ok");
  });
  it("Today is told only what is known to be broken", () => {
    const all = [
      zoomHealth({ ...kept, zoom_unsure_at: "2026-12-29T06:00:00Z" }),
      calendarHealth("google", { ...linked, state: "deleted" }),
      appleHealth({ fetchedAt: null, by: null }),
    ];
    expect(toFix(all).map((c) => c.service)).toEqual(["google"]);
    expect(toFix(undefined)).toEqual([]);
  });
});
