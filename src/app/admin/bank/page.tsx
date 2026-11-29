// /admin/bank: the question bank against its target. Real practice questions in each of the 72
// skills, level by level, against 210 a skill and 30 a level (computed live from the bank; the
// 2026-11-29 count is in prototypes/SKILL-COUNTS-2026-11-29.md). The review queue and the reports are
// one tap away. Read only: nothing here writes to the bank.
import type { Metadata } from "next";
import Link from "next/link";
import { searchBank } from "@/lib/admin/bank";
import { adminPage } from "@/lib/admin/portal/guard";
import {
  TARGET_LEVEL,
  TARGET_SKILL,
  loadReports,
  loadSkillCounts,
  shortfall,
} from "@/lib/admin/portal/bank";
import { skill72 } from "@/lib/skills/ids72";
import SearchBox from "../_portal/SearchBox";
import { Band, Chip, Empty, Figure, Figures, Pane, Row, Rows, show, ui } from "../_portal/ui";
import t from "./bank.module.css";

export const metadata: Metadata = { title: "Questions | Karman admin" };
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
  const [counts, reports, search] = await Promise.all([
    loadSkillCounts(),
    loadReports(),
    q ? searchBank(q).catch(() => ({ hits: [], more: false })) : Promise.resolve(null),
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

  return (
    <div className={ui.stack}>
      <Pane label="The bank">
        <div className={ui.head}>
          <h2>The bank</h2>
          <Link className={ui.btn} data-kind="main" href="/admin/bank/review">
            Review generated
          </Link>
        </div>
        <Figures n={4}>
          <Figure
            label="For practice"
            value={show(practice)}
            note={`${show(exams)} held for exams`}
          />
          <Figure
            label="Skills at 210"
            value={`${atTarget} of 72`}
            note={`${allLevels} with 30 at every level`}
            tone={atTarget === 72 ? "good" : undefined}
          />
          <Figure label="Still needed" value={show(needed)} note="To reach 30 at every level" />
          <Figure
            label="Under 100"
            value={show(under100)}
            note="Skills"
            tone={under100 ? "warn" : "good"}
          />
          <Figure
            label="Generated"
            value={show(generated)}
            note={`${show(reviewed)} read by you`}
            href="/admin/bank/review"
          />
          <Figure
            label="Reported"
            value={show(reports.length)}
            note="By students and you"
            href="/admin/bank/reports"
            tone={reports.length ? "warn" : undefined}
          />
        </Figures>
      </Pane>

      <Pane title="Find a question">
        <SearchBox placeholder="Words from the question, or its id" label="Search questions" />
        {search &&
          (search.hits.length === 0 ? (
            <Empty title="No question matches">
              Try fewer words, or the first characters of its id.
            </Empty>
          ) : (
            <Rows label="Questions found">
              {search.hits.map((h) => (
                <Row
                  key={h.id}
                  href={`/admin/bank/${h.id}`}
                  title={h.stem || "No text"}
                  detail={[
                    h.skillId ? (skill72(h.skillId)?.name ?? h.skillId) : null,
                    h.level ? `Level ${h.level}` : null,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  end={h.archived ? <Chip>Archived</Chip> : undefined}
                />
              ))}
            </Rows>
          ))}
      </Pane>

      <Pane title="By skill">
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
        <p className={ui.note}>
          Fewest first. A level is shown in full ink once it has {TARGET_LEVEL}.
        </p>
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
              {shown.map((c) => (
                <tr key={c.id}>
                  <th scope="row">
                    <span className={t.skill}>{c.name}</span>
                    <Band
                      parts={[
                        {
                          share: c.practice / TARGET_SKILL,
                          tone: c.practice >= TARGET_SKILL ? "good" : undefined,
                        },
                      ]}
                      label={`${c.practice} of ${TARGET_SKILL}`}
                    />
                  </th>
                  <td data-num>
                    <b>{c.practice}</b>
                  </td>
                  {c.levels.map((n, i) => (
                    <td key={i} data-num data-short={n < TARGET_LEVEL || undefined}>
                      {n}
                    </td>
                  ))}
                  <td data-num>{c.exams}</td>
                  <td data-num>
                    {c.generated ? (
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
      </Pane>
    </div>
  );
}
