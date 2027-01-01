// /admin/bank: the question bank against its target. Real practice questions in each of the eight
// domains (a domain opens its skills, level by level), against 210 a skill and 30 a level (computed live from the bank; the
// 2026-11-29 count is in prototypes/SKILL-COUNTS-2026-11-29.md). The review queue and the reports are
// one tap away. Read only: nothing here writes to the bank.
import type { Metadata } from "next";
import Link from "next/link";
import MathText from "@/components/learn/MathText";
import { searchBank, skillLabel } from "@/lib/admin/bank";
import { sayStem } from "@/lib/admin/say-stem";
import { adminPage } from "@/lib/admin/portal/guard";
import {
  TARGET_LEVEL,
  TARGET_SKILL,
  loadReports,
  loadBankCounts,
  shortfall,
} from "@/lib/admin/portal/bank";
import SearchBox from "../_portal/SearchBox";
import BankTabs from "./BankTabs";
import {
  Chip,
  Empty,
  Facts,
  Figure,
  Figures,
  Meter,
  Pane,
  Row,
  Rows,
  Sub,
  outOf,
  show,
  ui,
} from "../_portal/ui";
import t from "./bank.module.css";
import { SKILLS72, skill72 } from "@/lib/skills/ids72";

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
    loadReports(),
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
              value: !reports ? (
                "Not read"
              ) : reports.length ? (
                <Chip tone="warn">{show(reports.length)}</Chip>
              ) : (
                show(reports.length)
              ),
              href: "/admin/bank/reports",
            },
          ]}
        />
      </Pane>

      <Pane title="Find a question">
        <SearchBox placeholder="Words from the question, or its id" label="Search questions" />
        <div role="status">
          {search === "failed" ? (
            <Empty title="The search did not go through">Try again in a moment.</Empty>
          ) : search?.short ? (
            <Empty title="Type at least two letters" />
          ) : search && search.hits.length === 0 ? (
            <Empty title="No question matches">
              Try fewer words, or the first characters of its id.
            </Empty>
          ) : search ? (
            <p className={ui.note}>
              {search.more
                ? `The first ${search.hits.length}. More words find fewer.`
                : `${search.hits.length} found`}
            </p>
          ) : null}
        </div>
        {search && search !== "failed" && search.hits.length > 0 && (
          <Rows label="Questions found">
            {search.hits.map((h) => (
              <Row
                key={h.id}
                href={`/admin/bank/${h.id}`}
                say={h.stem ? sayStem(h.stem) : undefined}
                title={
                  h.stem ? (
                    <span className={t.stem}>
                      <MathText text={h.stem} />
                    </span>
                  ) : (
                    "No text"
                  )
                }
                detail={[
                  h.skillId ? (skill72(h.skillId)?.name ?? skillLabel(h.skillId)) : null,
                  h.level ? `Level ${h.level}` : null,
                ]
                  .filter(Boolean)
                  .join(", ")}
                end={h.archived ? <Chip>Archived</Chip> : undefined}
              />
            ))}
          </Rows>
        )}
      </Pane>

      <Pane
        title="Domains"
        action={
          <nav className={ui.seg} aria-label="Section">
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
          </nav>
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
