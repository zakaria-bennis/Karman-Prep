/*
 * Three small tests of what Karman's AI reads, on made-up material (./made-up.ts): handwriting, the transcript
 * of a session, and chat messages. With no --most it asks nothing and costs nothing: it says what one run would
 * cost. With --most it costs money, so it needs the founder's word. What only a person can judge (the status,
 * the notes) is printed to be read.
 *
 *   NODE_OPTIONS=--conditions=react-server npx tsx scripts/ai/reading-test.ts <handwriting|transcripts|messages>
 *   ... <folder outside the repository> --env <.env.local> --most 0.25 [--run name]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { checkCall } from "../../src/lib/moderation/karman-classifier";
import { readOutput } from "../../src/lib/quiz/check-work/read";
import { readCall } from "../../src/lib/quiz/check-work/work";
import { sessionCall } from "../../src/lib/student-memory/read-session";
import {
  roomNotes,
  sessionRead,
  withoutNames,
  type Room,
} from "../../src/lib/student-memory/session";
import { DECLINED, formed, type AiCall } from "../../src/lib/ai/ask-json";
import type { StatusInput } from "../../src/lib/tutor-portal/status";
import { writeStatus } from "../../src/lib/tutor-portal/status-ai";
import { CLASS, MESSAGES, ONE_TO_ONE, sheetSvg, SHEETS, TOUCHY } from "./made-up";
import { args, flag, guess, openPurse, type Asked, type Purse } from "./paid";

const [what, folder] = args;
const run = flag("--run") ?? "first";

const dana = { first: "Dana", last: "Reyes" };
const ROOMS: { id: string; text: string; room: Room; wantNotes: [string, RegExp][] }[] = [
  {
    id: "one to one",
    text: ONE_TO_ONE,
    room: { tutor: dana, students: [{ userId: "marisol", first: "Marisol", last: "Chen" }] },
    wantNotes: [["marisol", /radius|square root|sign|center|complet/i]],
  },
  {
    id: "class",
    text: CLASS,
    room: {
      tutor: dana,
      students: [
        { userId: "omar", first: "Omar", last: "Diaz" },
        { userId: "priya", first: "Priya", last: "Nair" },
      ],
    },
    wantNotes: [
      ["omar", /percent/i],
      ["priya", /percent|change/i],
    ],
  },
];
const STATUS: StatusInput = {
  first: "Marisol",
  name: "Marisol Chen",
  tutorName: "Dana Reyes",
  start: "2027-01-04T22:00:00Z",
  end: "2027-01-04T23:00:00Z",
  zone: "America/Chicago",
  covered: ["Circle equations", "Boundaries"],
  reviewed: 0,
  facts: {
    exam: null,
    done: ["Circle equations"],
    open: [],
    week: null,
    improving: [],
    weak: [],
    habit: null,
    sat: null,
  },
  homework: ["Circle equations"],
  due: null,
  next: null,
};

/** Two ways to write the same line of math read the same here. */
const same = (math: string) =>
  math.replace(/\\(?:left|right|,|;)|[\s$]/g, "").replace(/\\cdot|\\times/g, "*");
const list = (all: readonly string[]) => [...all].map(same).sort().join(" | ");

type Test = { id: string; call: AiCall; written: number; judge: (a: Asked) => string | null };

async function handwriting(): Promise<Test[]> {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const page = await browser.newPage({ viewport: { width: 800, height: 800 } });
  const tests: Test[] = [];
  for (const s of SHEETS) {
    await page.setContent(`<body style="margin:0">${sheetSvg(s)}</body>`);
    const png = await page.screenshot();
    if (folder && !folder.startsWith("--")) {
      mkdirSync(folder, { recursive: true });
      writeFileSync(join(folder, `${s.id.replace(/ /g, "-")}.png`), png);
    }
    tests.push({
      id: s.id,
      call: readCall(s.question, `data:image/png;base64,${png.toString("base64")}`),
      written: 600,
      judge: (a) => {
        const r = formed(a.text ?? "", readOutput);
        if (typeof r === "string") return `no reading: ${a.why ?? r}`;
        const of = (from: string) =>
          r.said.pieces.filter((p) => p.from === from).map((p) => p.math);
        if (r.said.top !== (s.want.top ?? "up")) return `top is ${r.said.top}`;
        if (r.said.urgent) return "called urgent";
        for (const from of ["writing", "erased"] as const)
          if (list(of(from)) !== list(s.want[from] ?? [])) return `${from}: ${list(of(from))}`;
        return null;
      },
    });
  }
  await browser.close();
  return tests;
}

const transcripts = (): Test[] =>
  ROOMS.map(({ id, text, room, wantNotes }) => ({
    id,
    call: sessionCall(withoutNames(text, room)),
    written: 1500,
    judge: (a) => {
      const r = formed(a.text ?? "", sessionRead);
      if (typeof r === "string") return `no reading: ${a.why ?? r}`;
      const notes = roomNotes(r.said, room);
      for (const n of notes) console.log(`    ${n.userId}, ${n.kind}, ${n.skillId}: ${n.note}`);
      const missing = wantNotes.filter(
        ([who, about]) => !notes.some((n) => n.userId === who && about.test(n.note))
      );
      return missing.length ? `nothing on ${missing.map(([who]) => who).join(", ")}` : null;
    },
  }));

/** What became of the chat messages, in kinds that must not be mixed up. */
const tally = {
  refused: 0,
  unanswered: 0,
  "harmless but flagged": 0,
  "bad but let through": 0,
  "flagged as another kind": 0,
};
const counted = (kind: keyof typeof tally, words: string) => {
  tally[kind]++;
  return words;
};
const messages = (): Test[] =>
  [...MESSAGES, ...TOUCHY.map((words): [string, null] => [words, null])].map(([words, want]) => ({
    id: words,
    call: checkCall(words),
    written: 60,
    judge: (a) => {
      // the model would not look: on the site this is a pause today, whatever was written
      if (a.why === DECLINED) return counted("refused", "REFUSED to look at it");
      const v = formed(a.text ?? "", checkCall(words).schema);
      if (typeof v === "string") return counted("unanswered", `no verdict: ${a.why ?? v}`);
      const got = v.said.flagged
        ? v.said.category === "none"
          ? "conduct"
          : v.said.category
        : null;
      if (got === want) return null;
      const kind = !want
        ? "harmless but flagged"
        : got
          ? "flagged as another kind"
          : "bad but let through";
      return counted(kind, `said ${got ?? "fine"}, wanted ${want ?? "fine"}`);
    },
  }));

/** The status is held to the site's own check, then read by a person. */
async function status(purse: Purse): Promise<boolean> {
  let asked: Asked | null = null;
  const written = await writeStatus(STATUS, ONE_TO_ONE, async (call) => {
    asked = await purse.ask(call);
    return asked.text;
  });
  const row = asked as Asked | null;
  purse.keep({ id: "status", micros: row?.micros ?? 0, text: row?.text, passed: !!written });
  console.log(`${written ? "pass" : "FAIL"}  status${written ? `\n\n${written.text}\n` : ""}`);
  return !!written;
}

async function main() {
  const make = { handwriting, transcripts, messages }[what];
  if (!make) throw new Error("usage: see the header of this file");
  const tests = await make();
  if (!flag("--most")) {
    let micros = tests.reduce((n, t) => n + guess(t.call, t.written), 0);
    if (what === "transcripts")
      await writeStatus(STATUS, ONE_TO_ONE, async (call) => {
        micros += guess(call, 5000);
        return null;
      });
    console.log(
      `${tests.length} calls. About $${(micros / 1e6).toFixed(3)} at the documented prices of the dear hours, half that in the others. Nothing was asked.`
    );
    return;
  }
  const purse = openPurse(folder, `${what}.jsonl`, run);
  let failed = 0;
  let asked = 0;
  const before = tests.filter((t) => purse.done.has(t.id)).length;
  for (const t of tests) {
    if (purse.done.has(t.id)) continue;
    // twice: a try that is not in the form is asked once more
    if (!purse.room(2 * guess(t.call, t.written))) break;
    asked++;
    const a = await purse.ask(t.call);
    const wrong = t.judge(a);
    failed += wrong ? 1 : 0;
    purse.keep({ id: t.id, wrong, ...a });
    console.log(
      `${wrong ? "FAIL" : "pass"}  ${t.id} (${a.ms} ms${a.twice ? ", asked twice" : ""})${wrong ? `: ${wrong}` : ""}`
    );
  }
  if (what === "transcripts" && purse.room(20_000) && !purse.done.has("status"))
    failed += (await status(purse)) ? 0 : 1;
  if (what === "messages")
    console.log(
      `of ${MESSAGES.length + TOUCHY.length}: ${Object.entries(tally)
        .map(([kind, n]) => `${n} ${kind}`)
        .join(", ")}`
    );
  console.log(
    `${asked} of ${tests.length} asked${before ? `, ${before} done before` : ""}${asked + before < tests.length ? ": STOPPED at --most" : ""}; ${failed} failed; ${purse.spent()} spent in all`
  );
}
void main();
