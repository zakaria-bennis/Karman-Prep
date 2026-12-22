import { describe, expect, it } from "vitest";
import { centralMoment, linkIn, needOf, type WorkshopFacts } from "./workshop-rules";
import { slotWords } from "./slot";

describe("a pasted link", () => {
  it("is taken out of Zoom's whole invitation", () => {
    expect(
      linkIn(
        "Karman is inviting you.\n\nJoin Zoom Meeting\nhttps://us02web.zoom.us/j/123?pwd=a.1\n\nMeeting ID: 123"
      )
    ).toBe("https://us02web.zoom.us/j/123?pwd=a.1");
  });
  it("may come without its front, and loses a full stop after it", () => {
    expect(linkIn("us02web.zoom.us/j/123")).toBe("https://us02web.zoom.us/j/123");
    expect(linkIn("Here: https://zoom.us/j/9.")).toBe("https://zoom.us/j/9");
  });
  it("is nothing when there is none, or when it is not https", () => {
    for (const t of ["", "tomorrow at 5", "javascript:alert(1)", "http://zoom.us/j/1"])
      expect(linkIn(t)).toBeNull();
  });
});

describe("a Central day and time", () => {
  it("is right in winter, in summer and on the day the clocks change", () => {
    const at = (d: string, t: string) => new Date(centralMoment(d, t)!).toISOString();
    expect(at("2027-01-10", "17:00")).toBe("2027-01-10T23:00:00.000Z");
    expect(at("2027-07-11", "17:00")).toBe("2027-07-11T22:00:00.000Z");
    expect(at("2027-03-14", "17:00")).toBe("2027-03-14T22:00:00.000Z");
    expect(at("2027-11-07", "17:00")).toBe("2027-11-07T23:00:00.000Z");
  });
  it("refuses a day or a time that is not one", () => {
    expect(centralMoment("2027-02-30", "17:00")).toBeNull();
    expect(centralMoment("2027-02-10", "25:00")).toBeNull();
    expect(centralMoment("", "17:00")).toBeNull();
  });
});

describe("what a workshop needs", () => {
  const now = Date.parse("2027-01-10T23:30:00Z");
  const w: WorkshopFacts = {
    startsAt: "2027-01-10T23:00:00Z",
    endsAt: "2027-01-11T00:00:00Z",
    hostId: "h",
    joinUrl: "https://zoom.us/j/1",
    recordingUrl: null,
    cancelled: false,
  };
  it("is said in the order he would deal with it", () => {
    expect(needOf(w, now)).toBe("live");
    expect(needOf(w, now - 3_600_000)).toBe("ready");
    expect(needOf({ ...w, hostId: null }, now)).toBe("host");
    expect(needOf({ ...w, joinUrl: null }, now)).toBe("link");
    expect(needOf({ ...w, hostId: null, joinUrl: null }, now)).toBe("both");
    expect(needOf(w, now + 3_600_000)).toBe("recording");
    expect(needOf({ ...w, recordingUrl: "https://x.co/1" }, now + 3_600_000)).toBe("done");
    expect(needOf({ ...w, cancelled: true }, now)).toBe("off");
  });
});

describe("a picked call time", () => {
  it("says whether it has passed, and nothing for words that are not a time", () => {
    const now = Date.parse("2026-12-22T18:00:00Z");
    expect(slotWords("2026-12-23 4:30 pm", now)?.passed).toBe(false);
    expect(slotWords("2026-12-21 4:30 pm", now)?.passed).toBe(true);
    expect(slotWords(null, now)).toBeNull();
  });
});
