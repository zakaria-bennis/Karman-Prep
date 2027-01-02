// Chat's Statuses lists: what waits for review, what waits for Zoom, and what went out.
import { describe, expect, it } from "vitest";
import { groupStatuses, type StatusRow } from "./status-list";

const NOW = Date.parse("2026-12-20T18:00:00Z");
const H = 3_600_000;
const iso = (ms: number) => new Date(ms).toISOString();

const row = (over: Partial<StatusRow> & { endsAgo: number }): StatusRow => {
  const { endsAgo, ...rest } = over;
  return {
    id: `b${endsAgo}`,
    who: "Maya Chen",
    studentId: "s1",
    start: iso(NOW - endsAgo - H),
    end: iso(NOW - endsAgo),
    status: "completed",
    sent: false,
    sentAt: null,
    draft: null,
    fromTranscript: false,
    ...rest,
  };
};

describe("groupStatuses", () => {
  it("puts a drafted session to review, the most urgent first", () => {
    const g = groupStatuses(
      [row({ endsAgo: 2 * H, draft: "auto" }), row({ endsAgo: 30 * H, draft: "auto" })],
      NOW,
      true
    );
    expect(g.review.map((r) => r.id)).toEqual([`b${30 * H}`, `b${2 * H}`]);
    expect(g.review[0].left).toBeLessThan(0);
  });

  it("keeps one Pay still waits for, after this week's", () => {
    const g = groupStatuses(
      [10, 30, 2, 1].map((d) => row({ endsAgo: d * 24 * H })),
      NOW,
      false
    );
    expect(g.review.map((r) => r.id)).toEqual([2, 1, 10, 30].map((d) => `b${d * 24 * H}`));
  });

  it("waits for Zoom's transcript for two hours, only with Zoom connected and no draft", () => {
    const fresh = row({ endsAgo: H });
    expect(groupStatuses([fresh], NOW, true).waiting).toHaveLength(1);
    expect(groupStatuses([fresh], NOW, false).review).toHaveLength(1);
    expect(groupStatuses([{ ...fresh, draft: "auto" }], NOW, true).review).toHaveLength(1);
    expect(groupStatuses([row({ endsAgo: 3 * H })], NOW, true).review).toHaveLength(1);
  });

  it("lists what went out in the last 14 days, the newest first", () => {
    const g = groupStatuses(
      [
        row({ endsAgo: 50 * H, sent: true, sentAt: iso(NOW - 48 * H) }),
        row({ endsAgo: 5 * H, sent: true, sentAt: iso(NOW - 4 * H) }),
        row({ endsAgo: 400 * H, sent: true, sentAt: iso(NOW - 15 * 24 * H) }),
      ],
      NOW,
      false
    );
    expect(g.sent.map((r) => r.id)).toEqual([`b${5 * H}`, `b${50 * H}`]);
  });

  it("leaves out sessions not yet over, cancelled, missed, or older than Pay lists", () => {
    const g = groupStatuses(
      [
        row({ endsAgo: -H }),
        row({ endsAgo: 2 * H, status: "cancelled" }),
        row({ endsAgo: 3 * H, status: "no_show" }),
        row({ endsAgo: 99 * 24 * H }),
      ],
      NOW,
      false
    );
    expect([...g.review, ...g.waiting, ...g.sent]).toHaveLength(0);
  });
});
