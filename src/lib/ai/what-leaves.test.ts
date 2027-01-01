// What leaves Karman, part by part: each real part is run against the stand-in, and nothing it was sent may
// name anybody. Invented people only.
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("./ledger", () => ({ withinCap: async () => true, noteSpend: async () => {} }));
vi.mock("./switches", () => ({ everyoneHas: async () => true }));
import { standIn } from "../../../scripts/ai/stand-in.mjs";
import { answerAfterHours } from "../chat-assistant/ask";
import { karmanAssistant } from "../message-assistant/ask";
import { answerAsk } from "../question-ask/tutor";
import { generateStatusDraft } from "../recap/recap-draft";
import { readReport } from "../score-reports/check";
import { writeStatus } from "../tutor-portal/status-ai";

let server: Server;
let sent = "";
type Body = { messages: { content: unknown }[] };
let reply: (body: Body) => string = () => "";
beforeAll(async () => {
  server = standIn({
    seen: (b: object) => void (sent += JSON.stringify(b)),
    reply: (b: Body) => reply(b),
  });
  await new Promise<void>((up) => server.listen(0, "127.0.0.1", up));
  const { port } = server.address() as AddressInfo;
  vi.stubEnv("AI_API_URL", `http://127.0.0.1:${port}/answers`);
  vi.stubEnv("AI_API_KEY", "made-up");
  vi.stubEnv("AI_MODEL_TUTOR", "deepseek-flash");
});
afterAll(() => {
  vi.unstubAllEnvs();
  server.closeAllConnections();
  server.close();
});
beforeEach(() => void (sent = ""));

const NAMED = /marisol|chen|dana|reyes|rosa|lincoln high|@home\.test|555/i;
const TALK = `Dana Reyes: Hi Marisol, how was Lincoln High School?
Marisol Chen: Good. My mom Rosa Chen says hi, she is rosa@home.test or 555 123 4567.
Dana Reyes: Marisol, square the radius. Marisol Chen, what is 6 squared?
Marisol Chen: 36`;

it("the tutor under a question: the student's own words, with their name and address out", async () => {
  reply = () =>
    JSON.stringify({ reply: "S1, square it.", urgent: false, got_it: null, noticed: null });
  const said = await answerAsk(
    "A circle has radius 6.",
    [
      {
        role: "user",
        content: "im marisol chen from Lincoln High School, marisol@home.test. why 36?",
      },
    ],
    null,
    undefined,
    { S1: ["Marisol", "Chen"] }
  );
  expect(said).toMatchObject({ reply: "Marisol, square it." });
  expect(sent).toContain("why 36?");
  expect(sent).not.toMatch(NAMED);
});

it("the tutor on Claude: the same words, with the same taken out", async () => {
  vi.stubEnv("AI_MODEL_TUTOR", "");
  vi.stubEnv("ANTHROPIC_API_KEY", "made-up");
  vi.spyOn(console, "error").mockImplementation(() => {});
  const call = vi.fn<typeof fetch>(async () => new Response("{}", { status: 401 }));
  vi.stubGlobal("fetch", call);
  const typed = "im marisol chen from Lincoln High School, marisol@home.test. why 36?";
  const said = await answerAsk(
    "A circle has radius 6.",
    [{ role: "user", content: typed }],
    null,
    undefined,
    { S1: ["Marisol", "Chen"] }
  );
  vi.unstubAllGlobals();
  vi.stubEnv("AI_MODEL_TUTOR", "deepseek-flash");
  // a refused key: off, and the other company is not asked in its place
  expect(said).toBe("off");
  expect(call).toHaveBeenCalledTimes(1);
  const [url, init] = call.mock.calls[0];
  expect(String(url)).toContain("api.anthropic.com");
  expect(String(init?.body)).toContain("why 36?");
  expect(String(init?.body)).not.toMatch(NAMED);
  expect(sent).toBe("");
});

it("the chat at night: the chat so far, naming neither of them", async () => {
  reply = () =>
    JSON.stringify({ reply: "Hi S1. T1 is back at 9.", needs_tutor: true, urgent: false });
  const said = await answerAfterHours({
    studentFirstName: "Marisol",
    tutorFirstName: "Dana",
    thread: [{ from: "tutor", text: "Good work Marisol!" }],
    message: "thanks dana, call me at 555-123-4567",
  });
  expect(said.reply).toBe("Hi Marisol. Dana is back at 9.");
  expect(sent).not.toMatch(NAMED);
});

it("the team's reply drafts: the family's messages, naming nobody", async () => {
  reply = () =>
    JSON.stringify({
      state: "needs_you",
      summary: "P1 asks to move S1's session.",
      asking: "A new time",
      draft_kind: "reschedule",
      draft: "Hi P1, happy to. T1",
    });
  const read = await karmanAssistant().read({
    today: "2027-01-04",
    parentFirstName: "Rosa",
    studentFirstName: "Marisol",
    lastNames: { parent: "Chen", student: "Chen" },
    senderFirstName: "Dana",
    upcoming: [{ kind: "Private session", startsAt: "2027-01-05T22:00:00Z", with: "Dana Reyes" }],
    thread: [
      {
        id: "1",
        from: "parent",
        authorName: "Rosa Chen",
        body: "Can Dana see Marisol on Friday? rosa@home.test",
        kind: "message",
        status: "open",
        createdAt: "2027-01-03T22:00:00Z",
        sessionStartsAt: null,
      } as never,
    ],
  });
  expect(read?.output.summary).toBe("Rosa asks to move Marisol's session.");
  expect(read?.output.draft).toBe("Hi Rosa, happy to. Dana");
  expect(sent).not.toMatch(NAMED);
});

it("a status to parents: the facts and the transcript, naming nobody it knows", async () => {
  const line = "S1 worked through the circle questions with us and wrote each step on paper. ";
  reply = () => `${line.repeat(5)}\n\n${line.repeat(5)}`;
  const status = await writeStatus(
    {
      first: "Marisol",
      name: "Marisol Chen",
      tutorName: "Dana Reyes",
      start: "2027-01-04T22:00:00Z",
      end: "2027-01-04T23:00:00Z",
      zone: "America/Chicago",
      covered: [],
      reviewed: 0,
      facts: {
        exam: null,
        done: [],
        open: [],
        week: null,
        improving: [],
        weak: [],
        habit: null,
        sat: null,
      },
      homework: [],
      due: null,
      next: null,
    } as never,
    TALK.replace("My mom Rosa Chen", "My mom")
  );
  expect(status?.text).toContain("Marisol worked through the circle questions");
  expect(status?.text).not.toContain("S1");
  // the one name nobody told us, were it there, would stay: that is said in the privacy list
  expect(sent).not.toMatch(NAMED);
});

it("a recap draft: the transcript, naming nobody it knows", async () => {
  const keys = (b: Body) =>
    [...String(b.messages[0].content).matchAll(/"([a-z_]+_[a-z_]+)":""/g)].map((m) => m[1]);
  reply = (b) => JSON.stringify(Object.fromEntries(keys(b).map((k) => [k, "S1 did well."])));
  const draft = await generateStatusDraft(TALK.replace("My mom Rosa Chen", "My mom"), {
    sessionType: "individual",
    studentName: "Marisol Chen",
    tutorName: "Dana Reyes",
    sessionDate: "Monday",
    sessionDurationMinutes: 60,
  });
  expect(draft?.student_performance_progress).toBe("Marisol did well.");
  expect(sent).not.toMatch(NAMED);
});

it("a score report: pictures with the name painted over, and nothing of a page with no such name", async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([612, 792]);
  ["SAT Score Report", "Name: Marisol Chen", "Total Score 1320"].forEach((t, i) =>
    page.drawText(t, { x: 60, y: 700 - i * 40, size: 18, font })
  );
  const bytes = await pdf.save();
  reply = () =>
    JSON.stringify({
      is_sat_score_report: true,
      test_date: null,
      total: 1320,
      reading_writing: null,
      math: null,
      signs_of_editing: [],
      note: "Fine.",
    });
  const meta = { annotationSubtypes: [], pageCount: 1, eofCount: 1, formFieldCount: 0 } as never;
  expect((await readReport(bytes, meta, ["Marisol", "Chen"]))?.total).toBe(1320);
  expect(sent).toContain("data:image/png;base64,");
  expect(sent).not.toContain("application/pdf");
  expect(sent).not.toMatch(/marisol|chen/i);
  sent = "";
  expect(await readReport(bytes, meta, ["Omar", "Diaz"])).toBeNull();
  expect(sent).toBe("");
});
