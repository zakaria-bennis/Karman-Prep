#!/usr/bin/env node
/*
 * A stand-in for the AI company, for tests and for trying the site with no key and no cost. It speaks the same
 * chat format on this computer alone, and the path says how it behaves:
 *   /answers        a good answer
 *   /refuses        it will not look at what it was shown
 *   /late           it says nothing for a long time
 *   /blank          it wrote sentences, so in JSON mode nothing but spaces comes back
 *   /nonsense       words that are not the form asked for
 *   /stops          it breaks off in the middle
 *   /cut            the line is cut in the middle of the answer
 *   /busy           too many calls at once
 *   /empty-purse    no money left on the account
 *
 *   node scripts/ai/stand-in.mjs 4777
 *   AI_API_URL=http://127.0.0.1:4777/answers AI_API_KEY=made-up npm run dev:next
 */
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

/** An answer for each part, told apart by what its form asks for. */
const GOOD = [
  [
    "got_it",
    {
      reply: "The radius is 6, because 6 squared is 36. What is the center?",
      got_it: null,
      urgent: false,
      noticed: null,
    },
  ],
  [
    "needs_tutor",
    {
      reply: "I'm Karman's automated assistant. Your tutor will see this at 9 AM.",
      needs_tutor: true,
      urgent: false,
    },
  ],
  ["flagged", { flagged: false, category: "none", reason: "fine" }],
  [
    "draft_kind",
    {
      state: "needs_you",
      summary: "A question is open.",
      asking: "A new time.",
      draft_kind: "reply",
      draft: "Hi, happy to help.",
    },
  ],
  [
    "pieces",
    {
      top: "up",
      pieces: [{ math: "4x = 28", from: "writing", sure: true }],
      drawing: null,
      urgent: false,
    },
  ],
  [
    "signs_of_editing",
    {
      is_sat_score_report: true,
      test_date: "2026-10-03",
      total: 1320,
      reading_writing: 650,
      math: 670,
      signs_of_editing: [],
      note: "Nothing odd.",
    },
  ],
  ["picks", { picks: [0] }],
  ["subject", { subject: "anything" }],
  ["notes", { notes: [] }],
];
const USAGE = { prompt_tokens: 1000, prompt_cache_hit_tokens: 900, completion_tokens: 50 };

const goodFor = (body) => {
  const system = String(body.messages?.[0]?.content ?? "");
  const shape = system.split("in this shape:").at(-1);
  const found = body.response_format && GOOD.find(([key]) => shape.includes(`"${key}"`));
  return found ? JSON.stringify(found[1]) : "You can start with the free plan at any time.";
};

/** `seen` gets each call's body; `reply` may write the answer.
 *  @param {{ seen?: (body: any, headers?: unknown) => void, reply?: (body: any) => string, lateMs?: number }} [options] */
export function standIn({ seen = () => {}, reply = goodFor, lateMs = 60_000 } = {}) {
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const part of req) raw += part;
    const body = JSON.parse(raw || "{}");
    seen(body, req.headers);
    const say = (content, finish_reason = "stop") =>
      JSON.stringify({
        model: body.model,
        choices: [{ message: { content }, finish_reason }],
        usage: USAGE,
      });
    const send = (text, status = 200) =>
      res.writeHead(status, { "content-type": "application/json" }).end(text);
    const how = req.url.split("/")[1];
    if (how === "answers") return send(say(reply(body)));
    if (how === "refuses") return send(say("", "content_filter"));
    if (how === "blank") return send(say("     "));
    if (how === "nonsense") return send(say("la la la, a private question"));
    if (how === "stops") return send(say('{"reply":"The rad', "insufficient_system_resource"));
    if (how === "busy") return send("{}", 429);
    if (how === "empty-purse") return send("{}", 402);
    res.writeHead(200, { "content-type": "application/json" });
    if (how === "cut") return res.write('{"choices":[{"mess', () => res.destroy());
    // late: the line is kept open with empty lines, as the company does
    res.write("\n");
    const timer = setTimeout(() => res.end(say(reply(body))), lateMs);
    res.on("close", () => clearTimeout(timer));
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.argv[2] ?? 4777);
  standIn().listen(port, "127.0.0.1", () =>
    console.log(`stand-in on http://127.0.0.1:${port}/answers`)
  );
}
