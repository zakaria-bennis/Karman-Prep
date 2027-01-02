// /admin/bank: the question bank against its target. Real practice questions in each of the eight
// domains (a domain opens its skills, level by level), against 210 a skill and 30 a level (computed live from the bank; the
// 2026-11-29 count is in prototypes/SKILL-COUNTS-2026-11-29.md). The review queue and the reports are
// one tap away. Read only: nothing here writes to the bank.
import type { Metadata } from "next";
import Link from "next/link";
import { SEARCH_MOST, searchBank } from "@/lib/admin/bank";
import { adminPage } from "@/lib/admin/portal/guard";
import { TARGET_LEVEL, TARGET_SKILL, loadBankCounts, shortfall } from "@/lib/admin/portal/bank";
import { reportsWaiting } from "@/lib/admin/portal/reports";
import BankSearch from "./BankSearch";
import BankTabs from "./BankTabs";
import { Seg } from "../_portal/Seg";
import { Chip, Facts, Figure, Figures, Meter, Pane, Sub, outOf, show, ui } from "../_portal/ui";
import t from "./bank.module.css";
import { SKILLS72 } from "@/lib/skills/ids72";
import wide from "../_portal/wide.module.css";

export const metadata: Metadata = { title: "Questions" };
export const dynamic = "force-dynamic";

const SECTIONS = [
  ["all", "Both"],
  ["math", "Math"],
  ["rw", "Reading and Writing"],
] as const;

export default async function BankPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await adminPage();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const section =
    typeof sp.section === "string" && ["math", "rw"].includes(sp.section) ? sp.section : "all";
  const [{ counts, generatedRead }, reports, search] = await Promise.all([
    loadBankCounts(),
    reportsWaiting(),
    q ? searchBank(q).catch(() => "failed" as const) : Promise.resolve(null),
  ]);
  const practice = counts.reduce((n, c) => n + c.practice, 0);
  const exams = counts.reduce((n, c) => n + c.exams, 0);
  const atTarget = counts.filter((c) => c.practice >= TARGET_SKILL).length;
  const under100 = counts.filter((c) => c.practice < 100).length;
  const allLevels = counts.filter((c) => c.levels.every((n) => n >= TARGET_LEVEL)).length;
  const generated = counts.reduce((n, c) => n + c.generated, 0);
  const reviewed = counts.reduce((n, c) => n + c.reviewed, 0);
  const needed = counts.reduce((n, c) => n + shortfall(c), 0);
  const shown = counts
    .filter(
      (c) => section === "all" || (section === "math" ? c.section === "Math" : c.section !== "Math")
    )
    .sort((a, b) => a.practice - b.practice);
  // the eight domains, each a line with its bar toward 210 a skill; a domain opens its skills
  const domains = [...new Set(shown.map((c) => c.domain))]
    .map((name) => {
      const skills = shown.filter((c) => c.domain === name);
      return {
        name,
        skills,
        practice: skills.reduce((n, c) => n + c.practice, 0),
        target: skills.length * TARGET_SKILL,
      };
    })
    .sort((a, b) => a.practice / a.target - b.practice / b.target);

  return (
    <div className={ui.stack}>
      <BankTabs here="/admin/bank" />
      <Pane
        title="The bank"
        action={
          <Link className={ui.btn} data-kind="main" href="/admin/bank/review">
            Review generated
          </Link>
        }
      >
        <Figures n={4}>
          <Figure
            label="Real questions"
            value={show(practice)}
            note={`For practice. ${show(exams)} more held for exams`}
          />
          <Figure
            label="Skills at 210"
            value={outOf(atTarget, SKILLS72.length)}
            note={`${allLevels} with 30 at every level`}
            tone={atTarget === SKILLS72.length ? "good" : undefined}
          />
          <Figure label="Still needed" value={show(needed)} note="To reach 30 at every level" />
          <Figure
            label="Under 100"
            value={show(under100)}
            note="Skills"
            tone={under100 ? "warn" : "good"}
          />
        </Figures>
        <div className={wide.under}>
          <Facts
            items={[
              {
                label: "Generated, apart from the real ones",
                value: generatedRead
                  ? `${show(generated)}, ${show(reviewed)} read`
                  : `Counts did not load, ${show(reviewed)} read`,
                href: "/admin/bank/review",
              },
              {
                label: "Reported",
                value:
                  reports === null ? (
                    "Not read"
                  ) : reports ? (
                    <Chip tone="warn">{show(reports)}</Chip>
                  ) : (
                    show(reports)
                  ),
                href: "/admin/bank/reports",
              },
            ]}
          />
        </div>
      </Pane>

      <Pane title="Find a question">
        <BankSearch q={q} found={search} most={SEARCH_MOST} />
      </Pane>

      <Pane
        title="Domains"
        action={
          <Seg label="Section">
            {SECTIONS.map(([k, label]) => (
              <Link
                key={k}
                href={k === "all" ? "/admin/bank" : `/admin/bank?section=${k}`}
                aria-current={section === k ? "page" : undefined}
                scroll={false}
              >
                {label}
              </Link>
            ))}
          </Seg>
        }
      >
        <p className={ui.note}>
          Fewest first. Open a domain for its skills; a level is in bold once it has {TARGET_LEVEL}.
        </p>
        {domains.map((d) => (
          <Sub
            key={d.name}
            domain
            summary={
              <>
                <b>{d.name}</b>
                <Meter
                  value={d.practice / d.target}
                  label={`${outOf(d.practice, d.target)} practice questions`}
                />
              </>
            }
            end={outOf(d.practice, d.target)}
          >
            <div className={ui.tableWrap}>
              <table className={`${ui.table} ${t.levels}`}>
                <thead>
                  <tr>
                    <th scope="col">Skill</th>
                    <th scope="col" data-num>
                      Practice
                    </th>
                    {[1, 2, 3, 4, 5, 6, 7].map((l) => (
                      <th key={l} scope="col" data-num>
                        L{l}
                      </th>
                    ))}
                    <th scope="col" data-num>
                      Exams
                    </th>
                    <th scope="col" data-num>
                      Generated
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {d.skills.map((c) => (
                    <tr key={c.id}>
                      <th scope="row">
                        <span className={t.skill}>{c.name}</span>
                        <Meter
                          value={c.practice / TARGET_SKILL}
                          label={outOf(c.practice, TARGET_SKILL)}
                        />
                      </th>
                      <td data-num>
                        <b>{c.practice}</b>
                      </td>
                      {c.levels.map((n, i) => (
                        <td
                          key={i}
                          data-num
                          data-short={n < TARGET_LEVEL || undefined}
                          data-full={n >= TARGET_LEVEL || undefined}
                        >
                          {n}
                        </td>
                      ))}
                      <td data-num>{c.exams}</td>
                      <td data-num>
                        {!generatedRead ? (
                          "Not loaded"
                        ) : c.generated ? (
                          <Link className={ui.link} href={`/admin/bank/review?skill=${c.id}`}>
                            {c.generated.toLocaleString("en-US")}
                          </Link>
                        ) : (
                          0
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Sub>
        ))}
      </Pane>
    </div>
  );
}
