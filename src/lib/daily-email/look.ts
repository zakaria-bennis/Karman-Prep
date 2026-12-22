/*
 * How the two daily emails look: the student's at 4 PM (src/lib/student-email) and the parent's at 8 PM
 * (src/lib/parent/daily-email.ts). One sheet, the day's tasks as rows, the week as a bar and one button, so
 * the two read as a pair. Email programs keep only part of a page's styles, so everything is drawn with
 * tables and inline styles, with no picture to load and nothing that says it was opened. The few classes
 * are for the programs that know a dark screen and a narrow one. Pure.
 */
import { esc } from "@/lib/parent/esc";

const INK = "#1d1a17";
const SOFT = "#5f5a52";
const GREEN = "#1f7a55";
const SANS = "font-family:'Hanken Grotesk',-apple-system,'Segoe UI',Roboto,Arial,sans-serif";
const SERIF = "font-family:'Young Serif',Georgia,'Times New Roman',serif;font-weight:400";

export interface EmailRow {
  name: string;
  /** "8 questions", "Lesson"; empty says nothing. */
  much: string;
  state: "done" | "todo" | "late";
}

/** A mark as big as a line of type: a green check for done, a ring for what waits. */
const mark = (done: boolean) =>
  done
    ? `<div style="width:20px;height:20px;border-radius:10px;background:${GREEN};color:#ffffff;font-size:13px;line-height:20px;font-weight:700;text-align:center">&#10003;</div>`
    : `<div class="ring" style="width:16px;height:16px;border-radius:10px;border:2px solid #a8a195;font-size:0;line-height:0">&nbsp;</div>`;

const row = (r: EmailRow) => {
  const done = r.state === "done";
  const much = [r.state === "late" ? "Late" : "", r.much].filter(Boolean).join(", ");
  return `<tr><td class="${done ? "done" : "wait"}" style="padding:0;background:${done ? "#e2f1e8" : "#f4f1ea"};border-radius:10px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="20" style="padding:14px 0 14px 14px">${mark(done)}</td>
<td style="padding:12px;font-size:16px;line-height:24px;font-weight:600">${esc(r.name)}</td>
<td class="soft" align="right" style="padding:12px 14px 12px 0;font-size:13px;line-height:24px;color:${SOFT};white-space:nowrap">${esc(much)}</td>
</tr></table></td></tr>
<tr><td height="8" style="height:8px;font-size:0;line-height:0">&nbsp;</td></tr>`;
};

/** The day's work, one row a task; past `most` the rest are counted, never dropped in silence. */
export function taskRows(rows: readonly EmailRow[], most = 6): string {
  const shown = rows.length > most ? rows.slice(0, most - 1) : rows;
  const more = rows.length - shown.length;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px">${shown.map(row).join("\n")}</table>${
    more
      ? `\n<p class="soft" style="margin:-8px 0 24px;font-size:13px;line-height:20px;color:${SOFT}">And ${more} more</p>`
      : ""
  }`;
}

/** This week's work as a line and a bar; nothing when none was given. */
export function weekBar({ done, given }: { done: number; given: number }): string {
  if (!given) return "";
  const part = Math.round((Math.min(done, given) / given) * 100);
  const cell = (width: number, color: string, name: string) =>
    width
      ? `<td class="${name}" width="${width}%" height="8" style="height:8px;background:${color};font-size:0;line-height:0">&nbsp;</td>`
      : "";
  return `<p style="margin:0 0 8px;font-size:16px;line-height:24px">${done} of ${given} tasks done this week.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;border-radius:4px;overflow:hidden"><tr>${cell(part, GREEN, "full")}${cell(100 - part, "#e6e1d6", "rest")}</tr></table>`;
}

export const line = (text: string) =>
  `<p style="margin:0 0 24px;font-size:16px;line-height:24px">${esc(text)}</p>`;

/** The last two words stay together, so no line is left with one word on it. */
const together = (text: string) => text.replace(/ (\S+)$/, "\u00a0$1");

/** The one thing to notice, on a panel of its own. */
export const panel = (text: string, kind: "win" | "do") =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr><td class="${kind}" style="padding:16px;border-radius:10px;background:${kind === "win" ? "#e2f1e8" : "#fbecd3"};font-size:16px;line-height:24px;font-weight:600">${esc(together(text))}</td></tr></table>`;

/** Words someone wrote, under their name. */
export const quote = (from: string, text: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr><td class="wait" style="padding:16px;border-radius:10px;background:#f4f1ea"><p class="soft" style="margin:0 0 4px;font-size:13px;line-height:20px;color:${SOFT}">${esc(from)}</p><p style="margin:0;font-size:16px;line-height:24px;white-space:pre-line">${esc(text)}</p></td></tr></table>`;

export const button = (label: string, href: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr><td class="go" align="center" bgcolor="#e88e1a" style="border-radius:24px;background:#e88e1a"><a href="${esc(href)}" style="display:block;padding:14px 24px;color:#24160a;text-decoration:none;font-size:16px;line-height:20px;font-weight:600">${esc(label)}</a></td></tr></table>`;

const DARK = `@media (prefers-color-scheme:dark){.out,.out td.out{background:#12151c!important}.sheet{background:#1c212b!important;color:#f6f1e8!important}.soft,.soft a{color:#b9b4a9!important}.wait{background:#272d39!important}.done,.win{background:#1e4636!important}.do{background:#4a3820!important}.rest{background:#333a47!important}.full{background:#4db98c!important}}
@media (max-width:520px){.out{padding:0!important}.sheet{border-radius:0!important}}`;

/** A whole email. `peek` is what an inbox shows beside the subject. */
export function sheet(e: {
  title: string;
  /** "Tuesday, December 22", over the title. */
  over?: string;
  peek: string;
  body: string;
  stop: string;
}): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(e.title)}</title><style>${DARK}</style></head>
<body class="out" style="margin:0;padding:0;background:#ece8df;${SANS}">
<div style="display:none;max-height:0;overflow:hidden">${esc(e.peek)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="out" align="center" style="padding:24px 12px;background:#ece8df">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px"><tr><td class="sheet" align="left" style="padding:32px 24px;border-radius:16px;background:#ffffff;color:${INK};${SANS}">
${e.over ? `<p class="soft" style="margin:0 0 4px;font-size:13px;line-height:20px;color:${SOFT}">${esc(e.over)}</p>\n` : ""}<h1 style="margin:0 0 24px;${SERIF};font-size:28px;line-height:36px">${esc(e.title)}</h1>
${e.body}
<p class="soft" style="margin:0;font-size:13px;line-height:20px;color:${SOFT}"><a href="${esc(e.stop)}" style="color:${SOFT}">Stop these emails</a></p>
</td></tr></table>
</td></tr></table>
</body></html>`;
}
