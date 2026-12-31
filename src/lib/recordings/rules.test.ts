import { describe, expect, it } from "vitest";
import { recordingPass, readRecordingPass } from "./door";
import { filesOf, monthsAfter, recordingsOn, viewOf, type ZoomFile } from "./rules";

const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

describe("session recordings", () => {
  it("are off unless the switch says on", () => {
    expect(recordingsOn({})).toBe(false);
    expect(recordingsOn({ SESSION_RECORDINGS: "off" })).toBe(false);
    expect(recordingsOn({ SESSION_RECORDINGS: "on" })).toBe(true);
  });

  it("are kept 3 calendar months, in a short month to its last day", () => {
    expect(day(monthsAfter(Date.parse("2027-01-05T22:00:00Z")))).toBe("2027-04-05");
    expect(day(monthsAfter(Date.parse("2026-11-30T22:00:00Z")))).toBe("2027-02-28");
    expect(day(monthsAfter(Date.parse("2027-05-31T22:00:00Z"), -3))).toBe("2027-02-28");
  });

  const file = (o: Partial<ZoomFile>): ZoomFile => ({
    file_type: "MP4",
    recording_type: "gallery_view",
    status: "completed",
    file_size: 10,
    download_url: "https://zoom.us/rec/download/a",
    recording_start: "2027-01-05T22:00:00Z",
    recording_end: "2027-01-05T22:30:00Z",
    ...o,
  });

  it("copies one view of each part, in order, and waits for one Zoom is still making", () => {
    const later = {
      recording_start: "2027-01-05T22:40:00Z",
      recording_end: "2027-01-05T23:00:00Z",
    };
    const shared = "shared_screen_with_speaker_view";
    const files = [
      file({ recording_type: shared, download_url: "2", ...later }),
      file({}),
      file({ recording_type: shared, download_url: "1" }),
      file({ file_type: "TRANSCRIPT" }),
    ];
    expect(filesOf([{ recording_files: files }])).toEqual([
      { url: "1", bytes: 10, seconds: 1800 },
      { url: "2", bytes: 10, seconds: 1200 },
    ]);
    const making = { recording_files: [file({ status: "processing" })] };
    expect(filesOf([{ recording_files: files }, making])).toBeNull();
    expect(filesOf([{ recording_files: files }, making], true)).toHaveLength(2);
    expect(filesOf([{ recording_files: [] }], true)).toBeNull();
  });

  it("say what became of one", () => {
    const now = Date.parse("2027-02-01T00:00:00Z");
    const row = {
      id: "r",
      state: "making" as const,
      tries: 0,
      delete_after: "2027-04-05T23:00:00Z",
    };
    expect(viewOf(row, now)?.state).toBe("making");
    expect(viewOf({ ...row, tries: 3 }, now)?.state).toBe("failed");
    expect(viewOf({ ...row, state: "ready" }, now)?.state).toBe("ready");
    expect(viewOf({ ...row, state: "ready" }, now + 90 * 86_400_000)?.state).toBe("gone");
    expect(viewOf({ ...row, state: "elsewhere" }, now)).toBeNull();
  });
});

describe("a recording's pass", () => {
  const id = "11111111-2222-4333-8444-555555555555";
  const now = Date.UTC(2027, 0, 6);
  const pass = recordingPass("s", id, 1, now);
  it("opens its own part for 15 minutes", () => {
    expect(readRecordingPass("s", pass, now + 14 * 60_000)).toEqual({ id, part: 1 });
    expect(readRecordingPass("s", pass, now + 16 * 60_000)).toBeNull();
  });
  it("opens nothing once changed, or with another secret", () => {
    expect(readRecordingPass("s", pass.replace(`${id}.1.`, `${id}.0.`), now)).toBeNull();
    expect(readRecordingPass("other", pass, now)).toBeNull();
    expect(readRecordingPass("s", "../../x", now)).toBeNull();
  });
});
