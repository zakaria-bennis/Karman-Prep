/*
 * How every Karman email looks. A picture of one of our own places (public/mail, cut from public/places), the
 * logo over it on the page, one serif headline, then pieces that look like the product: task rows, a session's
 * card, a score, and one button. Email programs keep only part of a page's styles, so everything is drawn with
 * tables and inline styles; the few classes are for the programs that know a dark screen and a narrow one.
 * Nothing says it was opened. What each email says is beside this file (student.ts, parent.ts, tutor.ts). Pure.
 */
import { POSTAL_ADDRESS } from "@/lib/marketing/offer";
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
<td style="padding:12px;font-size:16px;line-height:24px;font-weight:600;${BREAK}">${esc(r.name)}</td>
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

/** A word longer than the screen (a name, an address) breaks, and never pushes the email off the side. */
const BREAK = "overflow-wrap:anywhere;word-break:break-word";

/** Words as they stand, with an address in them made a link: not every mail program does that by itself. The
 *  full stop, comma, bracket or quote after an address is not part of it. */
const linked = (text: string) =>
  esc(text).replace(/https?:\/\/[^\s<]+/g, (all) => {
    const url = all.replace(/(?:[.,;:!?)\]]|&quot;|&#39;|&gt;)+$/, "");
    return `<a href="${url}" style="color:inherit">${url}</a>${all.slice(url.length)}`;
  });

export const line = (text: string) =>
  `<p style="margin:0 0 24px;font-size:16px;line-height:24px;${BREAK}">${linked(text)}</p>`;

/** The last two words stay together, so no line is left with one word on it, unless the two would not fit beside
 *  each other on a small phone. */
const together = (text: string) =>
  text.replace(/(\S+) (\S+)$/, (all, a: string, b: string) =>
    a.length + b.length < 14 ? `${a}\u00a0${b}` : all
  );

/** The one thing to notice, on a panel of its own. */
export const panel = (text: string, kind: "win" | "do") =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr><td class="${kind}" style="padding:16px;border-radius:10px;background:${kind === "win" ? "#e2f1e8" : "#fbecd3"};font-size:16px;line-height:24px;font-weight:600;${BREAK}">${esc(together(text))}</td></tr></table>`;

/** Words someone wrote, under their name. */
export const quote = (from: string, text: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr><td class="wait" style="padding:16px;border-radius:10px;background:#f4f1ea"><p class="soft" style="margin:0 0 4px;font-size:13px;line-height:20px;color:${SOFT}">${esc(from)}</p><p style="margin:0;font-size:16px;line-height:24px;white-space:pre-line;${BREAK}">${linked(text)}</p></td></tr></table>`;

export const button = (label: string, href: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr><td class="go" align="center" bgcolor="#e88e1a" style="mso-padding-alt:14px 24px;border-radius:24px;background:#e88e1a"><a href="${esc(href)}" style="display:block;padding:14px 24px;color:#24160a;text-decoration:none;font-size:16px;line-height:20px;font-weight:600;${BREAK}">${esc(label)}</a></td></tr></table>`;

/** One session: the day, the time, who with, and the way in. */
export const ticket = (t: { day: string; time: string; who: string; was?: string }) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr><td class="wait" style="padding:20px;border-radius:12px;background:#f4f1ea">${
    t.was
      ? `<p class="soft" style="margin:0 0 6px;font-size:14px;line-height:20px;color:${SOFT}">Was <s>${esc(t.was)}</s></p>`
      : ""
  }<p style="margin:0;${SERIF};font-size:22px;line-height:30px">${esc(t.day)}</p><p style="margin:2px 0 0;font-size:16px;line-height:24px;font-weight:600">${esc(t.time)}</p><p class="soft" style="margin:6px 0 0;font-size:14px;line-height:20px;color:${SOFT};${BREAK}">${esc(t.who)}</p></td></tr></table>`;

/** One number that matters, as large as on the Progress page (a code or a long amount smaller, to fit a phone), with what it is and how it moved. */
export const figure = (f: { label: string; value: string; note?: string }) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr><td align="left" style="padding:0"><p class="soft" style="margin:0;font-size:14px;line-height:20px;color:${SOFT}">${esc(f.label)}</p><p style="margin:0;${SERIF};font-size:${f.value.length > 5 ? "40px;line-height:48px" : "64px;line-height:72px"};${BREAK}">${esc(f.value)}</p>${
    f.note
      ? `<p class="up" style="margin:4px 0 0;font-size:16px;line-height:24px;font-weight:600;color:${GREEN}">${esc(f.note)}</p>`
      : ""
  }</td></tr></table>`;

/** Names and what each one is, one a line. */
export const facts = (rows: readonly (readonly [string, string])[]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px">${rows
    .map(
      ([k, v]) =>
        `<tr><td class="soft rule" style="padding:12px 0;border-top:1px solid #e6e1d6;font-size:15px;line-height:22px;color:${SOFT};${BREAK}">${esc(k)}</td><td class="rule" align="right" style="padding:12px 0 12px 16px;border-top:1px solid #e6e1d6;font-size:15px;line-height:22px;font-weight:600;${BREAK}">${esc(v)}</td></tr>`
    )
    .join("")}</table>`;

/** What to do, in order: a bold line and what it means. */
export const steps = (list: readonly { do: string; why?: string; href?: string }[]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px">${list
    .map(
      (one, i) =>
        `<tr><td width="32" valign="top" style="padding:0 12px 18px 0"><div class="num" style="width:28px;height:28px;border-radius:14px;background:#fbecd3;font-size:14px;line-height:28px;font-weight:700;text-align:center">${i + 1}</div></td><td valign="top" style="padding:2px 0 18px;${BREAK}"><p style="margin:0;font-size:16px;line-height:24px;font-weight:600">${one.href ? `<a href="${esc(one.href)}" style="color:inherit">${esc(one.do)}</a>` : esc(one.do)}</p>${one.why ? `<p class="soft" style="margin:2px 0 0;font-size:15px;line-height:22px;color:${SOFT}">${linked(one.why)}</p>` : ""}</td></tr>`
    )
    .join("")}</table>`;

/** Things that need care, in no order: a bold line and what it means, with no numbers. */
export const points = (list: readonly { what: string; why?: string }[]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px">${list
    .map(
      (one) =>
        `<tr><td class="rule" style="padding:14px 0;border-top:1px solid #e6e1d6"><p style="margin:0;font-size:16px;line-height:24px;font-weight:600">${esc(one.what)}</p>${one.why ? `<p class="soft" style="margin:2px 0 0;font-size:15px;line-height:22px;color:${SOFT}">${esc(one.why)}</p>` : ""}</td></tr>`
    )
    .join("")}</table>`;

/** Always the live site: a mail program cannot reach a developer's computer. */
const FILES = "https://karmanprep.com";
/** The pictures at the top (public/mail), 1120 by 440: each place by day and by night. */
export type Picture = `${"clouds" | "lake" | "river"}-${"day" | "night"}`;

const DARK = `@font-face{font-family:'Young Serif';src:url(${FILES}/mail/young-serif-latin-400-normal.woff2) format('woff2')}@font-face{font-family:'Hanken Grotesk';font-weight:100 900;src:url(${FILES}/mail/hanken-grotesk-latin-wght-normal.woff2) format('woff2')}
@media (prefers-color-scheme:dark){.out,.out td.out{background:#12151c!important}.sheet{background:#1c212b!important;color:#f6f1e8!important}.soft,.soft a{color:#b9b4a9!important}.wait{background:#272d39!important}.done,.win{background:#1e4636!important}.do,.num{background:#4a3820!important}.rest{background:#333a47!important}.full{background:#4db98c!important}.up{color:#7fd3ad!important}.rule{border-color:#333a47!important}}
@media (max-width:520px){.out{padding:0!important}.logo{padding:20px 24px!important}.sheet,.top img{border-radius:0!important}}`;

/** Outlook on Windows knows no widest width, so there the email sits in a table of its own. */
const OUTLOOK = [
  `<!--[if mso]><table role="presentation" width="560" align="center" cellpadding="0" cellspacing="0"><tr><td><![endif]-->`,
  `<!--[if mso]></td></tr></table><![endif]-->`,
] as const;

/** A whole email. `peek` is what an inbox shows beside the subject. */
export function sheet({
  address = POSTAL_ADDRESS,
  ...rest
}: {
  title: string;
  /** "Tuesday, December 22", over the title. */
  over?: string;
  peek: string;
  body: string;
  picture?: Picture;
  /** Under the button, quiet: who answers, or why this came. */
  foot?: string;
  /** Where these emails are turned off. Left out for one that must be sent (a payment, a session). */
  stop?: string;
  /** Karman's postal address; none while the setting is empty. A test passes its own. */
  address?: string;
}): string {
  const e = { address, ...rest };
  const quiet = [
    e.foot ? esc(e.foot) : "",
    e.stop ? `<a href="${esc(e.stop)}" style="color:${SOFT}">Stop these emails</a>` : "",
    e.address ? esc(e.address) : "",
  ].filter(Boolean);
  const round = e.picture ? "0 0 16px 16px" : "16px";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(e.title)}</title><style>${DARK}</style></head>
<body class="out" style="margin:0;padding:0;background:#ece8df;${SANS}">
<div style="display:none;max-height:0;overflow:hidden">${esc(e.peek)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="out" align="center" style="padding:24px 12px 40px;background:#ece8df">
${OUTLOOK[0]}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td class="logo" align="left" style="padding:0 4px 16px"><img src="${FILES}/brand/karman-logo-email.png" alt="Karman" width="120" style="display:block;width:120px;height:auto;border:0;font-size:22px;font-weight:700;color:#e88e1a"></td></tr>
${e.picture ? `<tr><td class="top" style="padding:0;font-size:0;line-height:0"><img src="${FILES}/mail/${e.picture}.jpg" alt="" width="560" style="display:block;width:100%;height:auto;border:0;border-radius:16px 16px 0 0"></td></tr>` : ""}
<tr><td class="sheet" align="left" style="padding:32px 32px 28px;border-radius:${round};background:#ffffff;color:${INK};${SANS}">
${e.over ? `<p class="soft" style="margin:0 0 4px;font-size:14px;line-height:20px;color:${SOFT}">${esc(e.over)}</p>\n` : ""}<h1 style="margin:0 0 20px;${SERIF};font-size:32px;line-height:40px;${BREAK}">${esc(together(e.title))}</h1>
${e.body}
${quiet.map((q) => `<p class="soft" style="margin:0 0 4px;font-size:13px;line-height:20px;color:${SOFT}">${q}</p>`).join("\n")}
</td></tr></table>
${OUTLOOK[1]}
</td></tr></table>
</body></html>`;
}
