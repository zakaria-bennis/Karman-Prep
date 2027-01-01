// Every door has a lock, and a new one without a lock fails here.
//
// A door is any export of a "use server" file (anyone can call it with any arguments, whatever the
// screens show) and any method of a route. Each must ask who is calling and check what it is given.
// A door that is meant to be open, or that knows the caller some other way, is written down below with
// the reason. Adding a line here is a decision to have reviewed, not a way to turn the test green.
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DoorScan } from "./scan";

const doors = new DoorScan(path.resolve(__dirname, "../../../..")).doors();

/** Doors that do not read a signed-in account, and what stands in its place. */
const OPEN: Record<string, string> = {
  "src/app/(site)/contact/actions.ts#sendContact": "public form, limited by address",
  "src/app/(site)/lead-actions.ts#submitLead": "public form, limited by address",
  "src/app/(site)/schools/school-call-actions.ts#submitSchoolCall":
    "public form, limited by address",
  "src/app/(site)/teach/actions.ts#beginApplication":
    "public form, limited by address and by email",
  "src/app/(site)/teach/actions.ts#saveAnswers":
    "the application's own key, in this browser's cookie",
  "src/app/(site)/teach/actions.ts#placeFile":
    "the application's own key, in this browser's cookie",
  "src/app/(site)/teach/actions.ts#askQuestion":
    "the application's own key, in this browser's cookie",
  "src/app/(site)/teach/actions.ts#stopLesson":
    "the application's own key, in this browser's cookie",
  "src/app/(site)/teach/actions.ts#wholeFile":
    "the application's own key, in this browser's cookie",
  "src/app/(site)/teach/actions.ts#newLink": "the application's own key, in this browser's cookie",
  "src/app/(site)/teach/actions.ts#turnLinkOff":
    "the application's own key, in this browser's cookie",
  "src/app/(site)/teach/actions.ts#mailLink": "the application's own key, in this browser's cookie",
  "src/app/(site)/teach/actions.ts#sendApplication":
    "the application's own key, in this browser's cookie",
  "src/app/(site)/teach/actions.ts#startOver":
    "the application's own key, in this browser's cookie",
  "src/app/(site)/teach/actions.ts#takeLink": "the application's private link",
  "src/app/(site)/teach/next/actions.ts#whereIStand": "the application's own sealed link",
  "src/app/(site)/teach/next/actions.ts#bookTime": "the application's own sealed link",
  "src/app/(site)/reserve/actions.ts#seatPaid": "the reservation's id with its Stripe session's",
  "src/app/api/admin/pdf-pipeline/dispatch/route.ts#POST": "retired: always refuses",
  "src/app/api/admin/pdf-pipeline/init-upload/route.ts#POST": "retired: always refuses",
  "src/app/api/ask/route.ts#POST": "the home page's question bar, limited by address",
  "src/app/api/build/route.ts#GET": "says which build is serving",
  "src/app/api/calendar/feed/[token]/route.ts#GET": "the secret token in the address",
  "src/app/api/consent/route.ts#GET": "the visitor's own cookie",
  "src/app/api/consent/route.ts#POST": "the visitor's own cookie",
  "src/app/api/email/stop/route.ts#GET": "the signature in the email's link",
  "src/app/api/email/stop/route.ts#POST": "the signature in the email's link",
  "src/app/api/email/subscribe/route.ts#POST": "public form, limited by address",
  "src/app/api/numbers/route.ts#GET": "the secret key in the Authorization header; counts only",
  "src/app/api/lessons/film/[pass]/route.ts#GET": "the signed pass in the address",
  "src/app/api/recordings/[pass]/route.ts#GET":
    "the signed pass in the address, given for 15 minutes",
  "src/app/api/photo/route.ts#GET": "the code beside the student's work",
  "src/app/api/photo/route.ts#POST": "the code beside the student's work",
  "src/app/api/up/route.ts#GET": "says whether the site answers",
  "src/app/api/webhooks/cal/route.ts#POST": "Cal.com's signature",
  "src/app/api/webhooks/fireflies-transcript/route.ts#POST": "Fireflies' signature",
  "src/app/api/webhooks/slack/route.ts#POST": "Slack's signature",
  "src/app/api/webhooks/tutor-zoom/route.ts#POST": "Zoom's signature",
  "src/app/api/webhooks/zoom/route.ts#POST": "Zoom's signature",
  "src/app/dev/as/route.ts#GET": "404 in production",
  "src/app/dev/tutor-application/question.ts#askQuestion": "a drawing: gives nothing in production",
  "src/app/join/pay/[token]/actions.ts#openCardAction":
    "the parent's signed link with its checkout",
  "src/app/join/student/[token]/start/route.ts#GET": "keeps the visitor's own invite in a cookie",
  "src/app/llms.txt/route.ts#GET": "public text",
};

/** Doors that take input and do not run it through a schema, and how they check it instead. */
const BY_HAND: Record<string, string> = {
  "src/app/(site)/reserve/parent/route.ts#GET": "a token, looked up as it is",
  "src/app/api/admin/pdf-pipeline/dispatch/route.ts#POST": "retired: always refuses",
  "src/app/api/admin/pdf-pipeline/init-upload/route.ts#POST": "retired: always refuses",
  "src/app/api/admin/pdf-pipeline/jobs/[id]/route.ts#GET": "an admin's, one id looked up",
  "src/app/api/admin/source-pdf/route.ts#GET":
    "an admin's, a file found by its row and never by its name",
  "src/app/api/admin/upload-textbook-image/route.ts#POST": "an admin's, size and first bytes",
  "src/app/api/admin/users/[id]/links/route.ts#GET": "an admin's, one id looked up",
  "src/app/api/cal/oauth/callback/route.ts#GET": "the state must match the cookie",
  "src/app/api/cal/oauth/start/route.ts#GET": "reads nothing from the address",
  "src/app/api/chat/dm/route.ts#GET": "the other person's id, looked up; a number with a ceiling",
  "src/app/api/chat/upload/route.ts#POST": "size, type and first bytes",
  "src/app/api/cron/cohort-setup-reminder/route.ts#POST": "reads only the secret",
  "src/app/api/cron/ingest-csv-inbox/route.ts#POST": "reads only the secret",
  "src/app/api/cron/trial-reminders/route.ts#POST": "reads only the secret",
  "src/app/api/email/stop/route.ts#GET": "the signature covers what is read",
  "src/app/api/email/stop/route.ts#POST": "the signature covers what is read",
  "src/app/api/lessons/film/[pass]/route.ts#GET": "the signature covers what is read",
  "src/app/api/recordings/[pass]/route.ts#GET": "the signature covers what is read",
  "src/app/api/photo/route.ts#GET": "the code must have a code's shape",
  "src/app/api/tutor/link/[service]/callback/route.ts#GET": "the state must match the cookie",
  "src/app/api/tutor/link/[service]/start/route.ts#GET": "one of a list of services",
  "src/app/api/webhooks/cal/route.ts#POST": "Cal.com's signed body",
  "src/app/api/webhooks/clerk/route.ts#POST": "Clerk's signed body",
  "src/app/api/webhooks/fireflies-transcript/route.ts#POST": "field by field, after its secret",
  "src/app/api/webhooks/slack/route.ts#POST": "Slack's signed body",
  "src/app/api/webhooks/stripe-connect/route.ts#POST": "Stripe's signed body",
  "src/app/api/webhooks/zoom/route.ts#POST": "Zoom's signed body",
  "src/app/dev/as/route.ts#GET": "404 in production; one of the test accounts",
  "src/app/join/student/[token]/start/route.ts#GET": "the token must have a token's shape",
  "src/app/learn/catalog-quiz-actions.ts#actionCompleteCatalogPractice": "an id, checked as one",
  "src/app/portal/route.ts#GET": "reads nothing from the address",
  "src/app/studio/helper-actions.ts#actionJoinStudio": "the token must have a token's shape",
};

const missing = (list: string[], known: Record<string, string>) =>
  list.filter((id) => !(id in known));

describe("doors", () => {
  it("are found at all", () => {
    expect(doors.length).toBeGreaterThan(400);
  });

  it("each asks who is calling, or is written down as open", () => {
    const unlocked = doors.filter((d) => !d.identity).map((d) => d.id);
    expect(missing(unlocked, OPEN)).toEqual([]);
    // a line that no longer names an open door is taken out
    expect(Object.keys(OPEN).filter((id) => !unlocked.includes(id))).toEqual([]);
  });

  it("each checks what it is given, or is written down with how it does", () => {
    const unchecked = doors.filter((d) => d.takesInput && !d.parses).map((d) => d.id);
    expect(missing(unchecked, BY_HAND)).toEqual([]);
    expect(Object.keys(BY_HAND).filter((id) => !unchecked.includes(id))).toEqual([]);
  });

  it("each admin action asks for an admin", () => {
    const open = doors.filter((d) => /^src\/app\/(admin|api\/admin)\//.test(d.id) && !d.admin);
    expect(
      missing(
        open.map((d) => d.id),
        OPEN
      )
    ).toEqual([]);
  });
});
