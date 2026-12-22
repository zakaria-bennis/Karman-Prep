/*
 * The student's daily email as HTML: the same paper, type and button as the parent's
 * (src/lib/parent/daily-email.ts). Nothing here is decoration: every line is their own day.
 */
import { esc } from "@/lib/parent/esc";
import { howLong } from "@/lib/study-plan/summary";
import type { StudentEmail } from "./model";

export const studentSubject = (e: StudentEmail) => {
  const n = e.tasks.length;
  return `${n} ${n === 1 ? "thing" : "things"} for today, about ${howLong(e.minutes)}`;
};

const days = (n: number) => (n === 1 ? "Your SAT is tomorrow." : `${n} days until your SAT.`);

export function studentHtml(
  e: StudentEmail,
  { today, stop }: { today: string; stop: string }
): string {
  const rows = e.tasks
    .map(
      (t) =>
        `<tr><td style="padding:12px 0;border-top:1px solid #e7e5e4;font-size:16px;font-weight:600">${esc(t.name)}</td><td align="right" style="padding:12px 0 12px 16px;border-top:1px solid #e7e5e4;font-size:16px;color:#57534e;white-space:nowrap">${esc(t.much)}</td></tr>`
    )
    .join("");
  const { done, given } = e.week;
  const lines = [
    e.win,
    done > 0 ? `${done} of ${given} tasks done this week.` : null,
    e.daysLeft === null ? null : days(e.daysLeft),
  ].filter((l) => l !== null);
  return `<!doctype html><html><body style="margin:0;background:#f5f5f4;font-family:'Hanken Grotesk',Arial,sans-serif;color:#1c1917">
<div style="max-width:480px;margin:0 auto;padding:40px 24px;background:#ffffff">
<h1 style="margin:0 0 24px;font-family:'Young Serif',Georgia,serif;font-weight:400;font-size:28px;line-height:36px">${e.firstName ? `${esc(e.firstName)}, about` : "About"} ${howLong(e.minutes)} today</h1>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 24px">${rows}</table>
<p style="margin:0 0 24px"><a href="${esc(today)}" style="display:inline-block;padding:12px 24px;background:#1c1917;color:#ffffff;text-decoration:none;border-radius:24px;font-size:16px;line-height:20px;font-weight:600">Open Today</a></p>
${lines.map((l) => `<p style="margin:0 0 8px;font-size:16px;line-height:24px">${esc(l)}</p>`).join("\n")}
<p style="margin:32px 0 0;font-size:13px;line-height:20px;color:#57534e"><a href="${esc(stop)}" style="color:#57534e">Stop these emails</a></p>
</div></body></html>`;
}
