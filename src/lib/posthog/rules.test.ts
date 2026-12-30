// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  BLOCKED,
  POSTHOG,
  agreed,
  anyOn,
  cleanStep,
  mayTell,
  onPublicPages,
  projectKey,
  cleanEvent,
  maskAttribute,
  maskText,
  mayWatch,
  type Switches,
  type Visitor,
} from "./rules";

const all: Switches = { key: "phc_test", site: true, portals: true, schools: true };
const yes: Visitor = {
  path: "/pricing",
  choice: "yes",
  signal: false,
  question: false,
  school: false,
};
const at = "https://karmanprep.com";
const draw = (html: string) => {
  document.body.innerHTML = html;
  return document.querySelector("[data-it]")!;
};

describe("when PostHog may run", () => {
  it("is off as built: no key and no switch", () => {
    expect(POSTHOG).toMatchObject({ key: "", portals: false, schools: false });
    expect([anyOn(POSTHOG), onPublicPages(POSTHOG)]).toEqual([false, false]);
    for (const path of ["/", "/pricing", "/onboarding", "/dashboard/student"])
      expect(mayWatch({ ...all, key: "" }, { ...yes, path })).toBe(false);
  });
  it("takes only a project key, and with it alone runs on the public pages and in no portal", () => {
    for (const wrong of [undefined, "", " ", "phx_private", "sk_live_1", "on"])
      expect(projectKey(wrong)).toBe("");
    const keyOnly = { key: projectKey("phc_test"), site: true, portals: false, schools: false };
    expect(mayWatch(keyOnly, yes)).toBe(true);
    for (const path of [
      "/dashboard/student",
      "/dashboard/parent",
      "/tutor",
      "/school",
      "/learn",
      "/billing",
    ])
      expect(mayWatch(keyOnly, { ...yes, path })).toBe(false);
  });
  it("counts a yes only when the words named PostHog", () => {
    expect(agreed("karman_replay_consent=yes")).toBeNull();
    expect(agreed("karman_replay_consent=yes; karman_posthog=yes")).toBe("yes");
    expect(agreed("karman_replay_consent=no; karman_posthog=yes")).toBe("no");
    expect(agreed("")).toBeNull();
  });
  it("needs a yes, and a browser that sends no signal", () => {
    expect(mayWatch(all, yes)).toBe(true);
    expect(mayWatch(all, { ...yes, choice: null })).toBe(false);
    expect(mayWatch(all, { ...yes, choice: "no" })).toBe(false);
    expect(mayWatch(all, { ...yes, signal: true })).toBe(false);
  });
  it("has one switch for the public pages, one for the portals and one for schools", () => {
    const site = { ...all, portals: false, schools: false };
    const portals = { ...all, site: false, schools: false };
    const student = { ...yes, path: "/dashboard/student" };
    expect([mayWatch(site, yes), mayWatch(site, student)]).toEqual([true, false]);
    expect([mayWatch(portals, yes), mayWatch(portals, student)]).toEqual([false, true]);
    expect(mayWatch(portals, { ...student, school: true })).toBe(false);
    expect(mayWatch(portals, { ...yes, path: "/school" })).toBe(false);
    expect(mayWatch(all, { ...student, school: true })).toBe(true);
    // the schools switch alone opens nothing
    expect(mayWatch({ ...all, site: false, portals: false }, { ...student, school: true })).toBe(
      false
    );
  });
  it("takes a person as a school's while that is not known", () => {
    expect(mayWatch({ ...all, schools: false }, { ...yes, school: null })).toBe(false);
  });
  it("never watches a question or Karman's own screens, whatever the switches say", () => {
    expect(mayWatch(all, { ...yes, question: true })).toBe(false);
    for (const path of ["/learn", "/learn/exam/99", "/admin/money", "/studio"])
      expect(mayWatch(all, { ...yes, path })).toBe(false);
  });
});

describe("what a recording may show", () => {
  it("shows headings, links and buttons of pages that are the same for everyone, and nothing else", () => {
    expect(maskText("Pricing", draw("<h1 data-it>x</h1>"), "/pricing")).toBe("Pricing");
    expect(maskText("Dear Maya", draw("<p data-it>x</p>"), "/pricing")).toBe("**** ****");
    expect(maskText("Hi Maya", draw("<h1 data-it>x</h1>"), "/dashboard/student")).toBe("** ****");
    expect(maskText("Maya", draw("<h1 data-it>x</h1>"), "/onboarding")).toBe("****");
    expect(maskText("Send", draw("<form><button data-it>x</button></form>"), "/schools")).toBe(
      "****"
    );
    expect(maskText("x", null, "/pricing")).toBe("*");
  });
  it("hides the name and email in the account menu, on every page", () => {
    const who = draw('<nav><div class="acct-wrap"><button><b data-it>x</b></button></div></nav>');
    expect(maskText("Maya", who, "/pricing")).toBe("****");
  });
  it("tells no click and no replay where a person answers something, a score above all", () => {
    for (const path of [
      "/onboarding",
      "/reserve",
      "/reserve/pay",
      "/checkout/pay",
      "/sat-scores-for-colleges",
      "/contact",
      "/call",
      "/auth/sign-up",
    ]) {
      for (const event of ["$snapshot", "$autocapture", "$rageclick"])
        expect(mayTell(event, path)).toBe(false);
      expect(mayTell("$pageview", path)).toBe(true);
    }
    expect(mayTell("$snapshot", "/pricing")).toBe(true);
  });
  it("tells which step of a form, never what was chosen in it", () => {
    expect(
      cleanStep({
        form: "onboarding",
        step: "score",
        kind: "next",
        seconds: 4,
        value: "1210",
        score: 1210,
      })
    ).toEqual({
      form: "onboarding",
      step: "score",
      kind: "next",
      seconds: 4,
    });
  });
  it("keeps only attributes about looks, and no picture", () => {
    expect(maskAttribute("class", "card")).toBe("card");
    for (const name of [
      "aria-label",
      "alt",
      "title",
      "placeholder",
      "value",
      "href",
      "src",
      "data-name",
    ])
      expect(maskAttribute(name, "Maya")).toBe("");
    expect(maskAttribute("style", "color:red;background:url('/a/maya.jpg?t=1')")).toBe(
      "color:red;background:none"
    );
    for (const tag of ["img", "video", "canvas", "iframe"]) expect(BLOCKED).toContain(tag);
  });
});

describe("what an event may carry", () => {
  it("has no title, no email, no search part and no id in an address", () => {
    const e = cleanEvent(
      {
        event: "$pageview",
        properties: {
          token: "phc_test",
          distinct_id: "0199-abc",
          title: "Maya Chen",
          $current_url: at + "/dashboard/parent?email=maya@x.com",
          $referrer: "https://mail.example/inbox/maya",
          note: "write to maya@x.com",
        },
      },
      at
    );
    expect(e.properties).toEqual({
      token: "phc_test",
      distinct_id: "0199-abc",
      $current_url: at + "/dashboard/parent",
      $referrer: "https://mail.example",
      note: "write to [email]",
    });
  });
  it("tells the kind of an error and its place in the code, never its words", () => {
    const e = cleanEvent(
      {
        event: "$exception",
        properties: {
          $exception_list: [{ type: "TypeError", value: "Maya is not defined", stacktrace: {} }],
          $exception_values: ["Maya is not defined"],
          $exception_message: "Maya is not defined",
        },
      },
      at
    );
    expect(JSON.stringify(e)).not.toContain("Maya");
    expect(JSON.stringify(e)).toContain("TypeError");
  });
});
