/*
 * One email, as its words and pieces: written once, drawn twice (the page a mail program shows, and the plain
 * text it falls back to, which also helps an email reach the inbox). Pure.
 */
import { POSTAL_ADDRESS } from "@/lib/marketing/offer";
import {
  button,
  facts,
  figure,
  line,
  panel,
  points,
  quote,
  sheet,
  steps,
  taskRows,
  ticket,
  type EmailRow,
  type Picture,
} from "./look";

export type Piece =
  | string
  | { rows: readonly EmailRow[] }
  | { session: { day: string; time: string; who: string; was?: string } }
  | { figure: { label: string; value: string; note?: string } }
  | { facts: readonly (readonly [string, string])[] }
  | { steps: readonly { do: string; why?: string; href?: string }[] }
  | { points: readonly { what: string; why?: string }[] }
  | { panel: string; kind?: "win" | "do" }
  | { quote: string; from: string }
  | { button: string; href: string };

export interface Mail {
  subject: string;
  /** Beside the subject in an inbox: says something the subject does not. */
  peek: string;
  title: string;
  over?: string;
  picture?: Picture;
  body: readonly (Piece | null | false | "" | undefined)[];
  foot?: string;
  /** It advertises (kinds.ts). Without a postal address to put in it, or a way to stop it, it is not sent. */
  offer?: true;
}

export const ASK = "Questions? Reply to this email.";

const pieces = (m: Mail) => m.body.filter((p): p is Piece => !!p);

/** A student with no name yet is "Your student" (runs/kit.ts), and "your student" inside a sentence. */
const midway = <T>(words: T): T => {
  if (typeof words === "string")
    return words.replace(/(?<=[\p{L}\d,:;] )Your student\b/gu, "your student") as T;
  if (Array.isArray(words)) return words.map(midway) as T;
  if (words && typeof words === "object")
    return Object.fromEntries(Object.entries(words).map(([k, v]) => [k, midway(v)])) as T;
  return words;
};

function draw(p: Piece): string {
  if (typeof p === "string") return line(p);
  if ("rows" in p) return taskRows(p.rows);
  if ("session" in p) return ticket(p.session);
  if ("figure" in p) return figure(p.figure);
  if ("facts" in p) return facts(p.facts);
  if ("steps" in p) return steps(p.steps);
  if ("points" in p) return points(p.points);
  if ("panel" in p) return panel(p.panel, p.kind ?? "win");
  if ("quote" in p) return quote(p.from, p.quote);
  return button(p.button, p.href);
}

function say(p: Piece): string {
  if (typeof p === "string") return p;
  if ("rows" in p) return p.rows.map((r) => `- ${r.name}${r.much ? `, ${r.much}` : ""}`).join("\n");
  if ("session" in p)
    return [p.session.day, p.session.time, p.session.who, p.session.was && `Was: ${p.session.was}`]
      .filter(Boolean)
      .join("\n");
  if ("figure" in p)
    return `${p.figure.label}: ${p.figure.value}${p.figure.note ? ` (${p.figure.note})` : ""}`;
  if ("facts" in p) return p.facts.map(([k, v]) => `${k}: ${v}`).join("\n");
  if ("steps" in p)
    return p.steps
      .map((s, i) => [`${i + 1}. ${s.do}`, s.why, s.href].filter(Boolean).join("\n   "))
      .join("\n");
  if ("points" in p)
    return p.points.map((x) => [x.what, x.why].filter(Boolean).join("\n")).join("\n\n");
  if ("panel" in p) return p.panel;
  if ("quote" in p) return `${p.from}: "${p.quote}"`;
  return `${p.button}: ${p.href}`;
}

/** What a mail program needs. `stop` is where this reader turns these emails off, when they can. */
export function drawMail(
  written: Mail,
  { stop, address = POSTAL_ADDRESS }: { stop?: string; address?: string } = {}
): { subject: string; html: string; text: string } {
  const m = midway(written);
  const body = pieces(m);
  return {
    subject: m.subject,
    html: sheet({ ...m, body: body.map(draw).join("\n"), stop, address }),
    text: [m.title, m.over, ...body.map(say), m.foot, stop && `Stop these emails: ${stop}`, address]
      .filter(Boolean)
      .join("\n\n"),
  };
}

/** "the placement exam" where a line starts with it. */
export const capital = (s: string) => s.replace(/^the /, "").replace(/^./, (c) => c.toUpperCase());
