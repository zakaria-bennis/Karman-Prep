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
import type { AiCall } from "../../src/lib/ai/ask-json";
import type { StatusInput } from "../../src/lib/tutor-portal/status";
import { writeStatus } from "../../src/lib/tutor-portal/status-ai";
import { CLASS, MESSAGES, ONE_TO_ONE, sheetSvg, SHEETS } from "./made-up";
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

const json = (text: string | null): unknown => {
  try {
    return JSON.parse((text ?? "").replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    return null;
  }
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
        const r = readOutput.safeParse(json(a.text));
        if (!r.success) return `no reading: ${a.why ?? "form"}`;
        const of = (from: string) =>
          r.data.pieces.filter((p) => p.from === from).map((p) => p.math);
        if (r.data.top !== (s.want.top ?? "up")) return `top is ${r.data.top}`;
        if (r.data.urgent) return "called urgent";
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
      const r = sessionRead.safeParse(json(a.text));
      if (!r.success) return `no reading: ${a.why ?? "form"}`;
      const notes = roomNotes(r.data, room);
      for (const n of notes) console.log(`    ${n.userId}, ${n.kind}, ${n.skillId}: ${n.note}`);
      const missing = wantNotes.filter(
        ([who, about]) => !notes.some((n) => n.userId === who && about.test(n.note))
      );
      return missing.length ? `nothing on ${missing.map(([who]) => who).join(", ")}` : null;
    },
  }));

const messages = (): Test[] =>
  MESSAGES.map(([words, want]) => ({
    id: words,
    call: checkCall(words),
    written: 60,
    judge: (a) => {
      const v = json(a.text) as { flagged?: boolean; category?: string } | null;
      if (typeof v?.flagged !== "boolean") return `no verdict: ${a.why ?? "form"}`;
      const got = v.flagged ? (v.category ?? "conduct") : null;
      return got === want ? null : `said ${got ?? "fine"}, wanted ${want ?? "fine"}`;
    },
  }));

/** The status is held to the site's own check, then read by a person. */
async function status(purse: Purse): Promise<void> {
  let asked: Asked | null = null;
  const written = await writeStatus(STATUS, ONE_TO_ONE, async (call) => {
    asked = await purse.ask(call);
    return asked.text;
  });
  const row = asked as Asked | null;
  purse.keep({ id: "status", micros: row?.micros ?? 0, text: row?.text, passed: !!written });
  console.log(`${written ? "pass" : "FAIL"}  status${written ? `\n\n${written.text}\n` : ""}`);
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
  for (const t of tests) {
    if (purse.done.has(t.id)) continue;
    if (!purse.room(20_000)) break;
    const a = await purse.ask(t.call);
    const wrong = t.judge(a);
    failed += wrong ? 1 : 0;
    purse.keep({ id: t.id, wrong, ...a });
    console.log(`${wrong ? "FAIL" : "pass"}  ${t.id} (${a.ms} ms)${wrong ? `: ${wrong}` : ""}`);
  }
  if (what === "transcripts" && purse.room(20_000) && !purse.done.has("status"))
    await status(purse);
  console.log(`${failed} failed; ${purse.spent()} spent in all`);
}
void main();
