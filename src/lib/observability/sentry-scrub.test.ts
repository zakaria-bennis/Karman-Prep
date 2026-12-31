import { describe, expect, it } from "vitest";
import type { ErrorEvent } from "@sentry/nextjs";
import { scrubBreadcrumb, scrubEvent, scrubText, scrubTransaction, scrubUrl } from "./sentry-scrub";

describe("scrubText", () => {
  it("drops URL query strings and keeps the path", () => {
    expect(scrubText("GET https://karmanprep.com/invite?token=abc123 failed")).toBe(
      "GET https://karmanprep.com/invite failed"
    );
    expect(scrubText("fetch /api/x?q=1&r=2 -> 500")).toBe("fetch /api/x -> 500");
  });

  it("masks email addresses", () => {
    expect(scrubText("no user jane.doe+sat@example.com found")).toBe("no user [email] found");
  });

  it("leaves ordinary text alone", () => {
    expect(scrubText("Why did this fail? Nobody knows.")).toBe("Why did this fail? Nobody knows.");
  });
});

describe("scrubUrl", () => {
  it("cuts the query and masks an email in the path", () => {
    expect(scrubUrl("https://karmanprep.com/u/a@b.co/x?ticket=t#top")).toBe(
      "https://karmanprep.com/u/[email]/x#top"
    );
  });
});

describe("scrubBreadcrumb", () => {
  it("scrubs the message and string data", () => {
    const crumb = scrubBreadcrumb({
      category: "fetch",
      message: "sent to a@b.co",
      data: { url: "/api/x?token=1", method: "GET", status_code: 200 },
    });
    expect(crumb).toEqual({
      category: "fetch",
      message: "sent to [email]",
      data: { url: "/api/x", method: "GET", status_code: 200 },
    });
  });
});

describe("scrubEvent", () => {
  it("scrubs the request, message, exceptions, user and breadcrumbs", () => {
    const event = scrubEvent({
      type: undefined,
      message: "boom for a@b.co",
      exception: { values: [{ type: "Error", value: "bad https://x.test/p?secret=1" }] },
      request: {
        url: "https://karmanprep.com/learn?email=a@b.co",
        query_string: "email=a@b.co",
        headers: { Referer: "https://karmanprep.com/auth?__clerk_ticket=t" },
      },
      user: { id: "u1", email: "a@b.co" },
      breadcrumbs: [{ message: "nav /x?y=1" }],
    } as ErrorEvent);

    expect(event.message).toBe("boom for [email]");
    expect(event.exception?.values?.[0].value).toBe("bad https://x.test/p");
    expect(event.request?.url).toBe("https://karmanprep.com/learn");
    expect(event.request?.query_string).toBeUndefined();
    expect(event.request?.headers?.Referer).toBe("https://karmanprep.com/auth");
    expect(event.user).toEqual({ id: "u1", email: "[email]" });
    expect(event.breadcrumbs?.[0].message).toBe("nav /x");
  });
});

describe("Page Studio invite secrets", () => {
  const SECRET = "aB3_-".repeat(8) + "abc";
  it("never leave in a URL, free text or a transaction name", () => {
    expect(scrubUrl(`https://karmanprep.com/studio/join/${SECRET}?x=1`)).toBe(
      "https://karmanprep.com/studio/join/[secret]"
    );
    expect(scrubText(`GET /studio/join/${SECRET} failed`)).toBe("GET /studio/join/[secret] failed");
    const event = scrubEvent({
      type: undefined,
      transaction: `/studio/join/${SECRET}`,
      request: {
        url: `https://karmanprep.com/studio/join/${SECRET}`,
        headers: { Referer: `https://karmanprep.com/studio/join/${SECRET}` },
      },
      breadcrumbs: [{ category: "navigation", data: { to: `/studio/join/${SECRET}` } }],
    } as never);
    expect(JSON.stringify(event)).not.toContain(SECRET);
  });
});

describe("addresses that are themselves a key", () => {
  const SECRET = "aB3_-".repeat(8) + "abc";
  const PATHS = [
    `/join/student/${SECRET}`,
    `/join/parent/${SECRET}`,
    `/join/pay/${SECRET}`,
    `/join/hours/${SECRET}`,
    `/family/${SECRET}`,
    `/family/${SECRET}/start`,
    `/api/lessons/film/${SECRET}`,
    `/api/calendar/feed/${SECRET}.ics`,
  ];

  it("lose the key in a URL and in free text, and keep a route's own name", () => {
    for (const path of PATHS) {
      expect(scrubUrl(`https://karmanprep.com${path}`)).not.toContain(SECRET);
      expect(scrubText(`GET ${path} failed`)).not.toContain(SECRET);
    }
    expect(scrubText(`/join/student/${SECRET}/start`)).toBe("/join/student/[secret]/start");
    expect(scrubText("GET /join/student/[token]")).toBe("GET /join/student/[token]");
  });

  it("lose it in what an error carries beside its text", () => {
    const event = scrubEvent({
      type: undefined,
      contexts: { nextjs: { request_path: `${PATHS[0]}?r=${SECRET}`, route_type: "render" } },
      extra: { tried: [{ url: `/reserve/welcome?r=${SECRET}` }] },
      request: { headers: { Authorization: `Bearer ${SECRET}`, cookie: SECRET, accept: "*/*" } },
    } as never);
    expect(JSON.stringify(event)).not.toContain(SECRET);
    expect(event.contexts?.nextjs?.route_type).toBe("render");
    expect(event.request?.headers).toEqual({ accept: "*/*" });
  });

  it("lose it in a timed page load", () => {
    const event = scrubTransaction({
      type: "transaction",
      transaction: `GET ${PATHS[1]}`,
      request: { url: `https://karmanprep.com${PATHS[2]}`, query_string: `r=${SECRET}` },
      contexts: { trace: { data: { "http.query": `?r=${SECRET}`, "http.method": "GET" } } },
      spans: [
        {
          description: `GET https://karmanprep.com${PATHS[0]}`,
          data: { "url.full": `https://karmanprep.com/reserve/welcome?r=${SECRET}` },
        },
      ],
    } as never);
    expect(JSON.stringify(event)).not.toContain(SECRET);
    expect(event.contexts?.trace?.data).toEqual({ "http.method": "GET" });
  });
});
