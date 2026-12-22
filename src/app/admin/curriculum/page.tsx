// /admin/curriculum: every lesson of the map, grouped by topic, with how many live questions each has
// (the goal is 100). A lesson opens to its text, video and questions. Questions students reported are
// in Questions, Reports.
import type { Metadata } from "next";
import Link from "next/link";
import {
  MATH_NODES,
  RW_NODES,
  SUBJECT_LABELS,
  TIER_LABELS,
  type CurriculumNode,
} from "@/data/curriculum";
import DidntLoad from "@/app/dashboard/student/_portal/DidntLoad";
import { adb, count } from "@/lib/admin/portal/db";
import { adminPage } from "@/lib/admin/portal/guard";
import { readAll } from "@/lib/db/read-all";
import SearchBox from "../_portal/SearchBox";
import {
  Chip,
  Empty,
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

export const metadata: Metadata = { title: "Curriculum | Karman admin" };
export const dynamic = "force-dynamic";

/** Live questions a lesson should have. */
const GOAL = 100;
const SECTIONS = [
  ["reading", RW_NODES],
  ["math", MATH_NODES],
] as const;

/** "Algebra: Linear Equations", with no long dash. */
const plain = (topic: string) => topic.replace(" \u2014 ", ": ");

/** How many live questions each lesson has, every one of them (a plain read stops at 1,000). */
async function liveByNode(): Promise<Map<string, number> | null> {
  try {
    const found = await readAll<{ node_id: string }>((from, to) =>
      adb()
        .from("quiz_questions")
        .select("node_id")
        .not("node_id", "is", null)
        .eq("is_live", true)
        .order("id")
        .range(from, to)
    );
    const by = new Map<string, number>();
    for (const q of found) by.set(q.node_id, (by.get(q.node_id) ?? 0) + 1);
    return by;
  } catch (err) {
    console.error("[admin/curriculum] the questions could not be counted", err);
    return null;
  }
}

export default async function CurriculumPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await adminPage();
  const q = ((await searchParams).q ?? "").trim().toLowerCase();
  const [live, loose] = await Promise.all([
    liveByNode(),
    count(
      adb()
        .from("quiz_questions")
        .select("id", { count: "exact", head: true })
        .is("node_id", null)
        .eq("is_live", true)
    ),
  ]);
  if (!live) return <DidntLoad />;
  const has = (n: CurriculumNode) => live.get(n.id) ?? 0;
  const all = [...RW_NODES, ...MATH_NODES];
  const found = q
    ? all.filter((n) => `${n.topic} ${n.description} ${n.id}`.toLowerCase().includes(q))
    : [];
  const lesson = (n: CurriculumNode) => (
    <Row
      key={n.id}
      href={`/admin/curriculum/${n.id}`}
      title={n.topic}
      detail={TIER_LABELS[n.tier]}
      end={
        <Chip tone={has(n) >= GOAL ? "good" : has(n) < 10 ? "warn" : undefined}>
          {outOf(has(n), GOAL)}
        </Chip>
      }
    />
  );
  return (
    <div className={ui.stack}>
      <Pane title="Lessons">
        <Figures n={4}>
          <Figure label="Lessons" value={show(all.length)} />
          <Figure label="Live questions" value={show(all.reduce((t, n) => t + has(n), 0))} />
          <Figure
            label="With none"
            value={show(all.filter((n) => has(n) === 0).length)}
            tone={all.some((n) => has(n) === 0) ? "warn" : "good"}
          />
          <Figure label="In no lesson" value={show(loose)} />
        </Figures>
        <SearchBox placeholder="A lesson's name, or its id" label="Find a lesson" />
        {q &&
          (found.length === 0 ? (
            <Empty title="No lesson matches">
              To find a question by its words, use{" "}
              <Link className={ui.link} href="/admin/bank">
                Questions
              </Link>
              .
            </Empty>
          ) : (
            <Rows label="Lessons found">{found.map(lesson)}</Rows>
          ))}
      </Pane>
      {!q && (
        <div className={ui.cols}>
          {SECTIONS.map(([subject, nodes]) => (
            <Pane key={subject} title={SUBJECT_LABELS[subject]}>
              {[...new Set(nodes.map((n) => n.topic_cluster))].map((topic) => {
                const mine = nodes
                  .filter((n) => n.topic_cluster === topic)
                  .sort((a, b) => a.tier - b.tier);
                const done = mine.reduce((t, n) => t + Math.min(GOAL, has(n)), 0);
                return (
                  <Sub
                    key={topic}
                    domain
                    summary={
                      <>
                        <b>{plain(topic)}</b>
                        <Meter
                          value={done / (mine.length * GOAL)}
                          label={`${outOf(done, mine.length * GOAL)} questions`}
                        />
                      </>
                    }
                    end={mine.length === 1 ? "1 lesson" : `${mine.length} lessons`}
                  >
                    <Rows label={`${plain(topic)} lessons`}>{mine.map(lesson)}</Rows>
                  </Sub>
                );
              })}
            </Pane>
          ))}
        </div>
      )}
    </div>
  );
}
